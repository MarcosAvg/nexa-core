import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'

export type SnapshotRow = Record<string, unknown>

export type ProgressReporter = (
  processed: number,
  details?: Record<string, unknown>,
) => Promise<void> | void

export type ImportState = {
  status: 'idle' | 'snapshot_ready' | 'importing' | 'completed'
  snapshotAt: string | null
  snapshotBy: string | null
  completedAt: string | null
  report: Record<string, unknown>
}

export async function loadRows(
  db: Executor,
  tableName: string,
): Promise<SnapshotRow[]> {
  const result = await db.execute(sql`
    select data from legacy_import.snapshots
    where table_name = ${tableName}
    order by source_id
  `)
  return (result.rows as Array<{ data: SnapshotRow }>).map((row) => row.data)
}

function isoOrNull(value: unknown): string | null {
  if (value == null) return null
  if (value instanceof Date) return value.toISOString()
  const parsed = new Date(String(value))
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}

export async function getState(db: Executor): Promise<ImportState> {
  const result = await db.execute(sql`
    select status, snapshot_at, snapshot_by, completed_at, report
    from legacy_import.state where id = true
  `)
  const row = result.rows[0] as
    | {
        status: ImportState['status']
        snapshot_at: Date | string | null
        snapshot_by: string | null
        completed_at: Date | string | null
        report: Record<string, unknown>
      }
    | undefined
  if (!row) throw new Error('legacy_import.state is missing')
  return {
    status: row.status,
    snapshotAt: isoOrNull(row.snapshot_at),
    snapshotBy: row.snapshot_by,
    completedAt: isoOrNull(row.completed_at),
    report: row.report ?? {},
  }
}

export async function requireSnapshot(db: Executor): Promise<ImportState> {
  const state = await getState(db)
  if (state.status === 'idle') {
    throw new AppError(
      409,
      'snapshot_required',
      'Primero crea el snapshot de la base anterior',
    )
  }
  return state
}

export async function ensureNotCompleted(db: Executor): Promise<ImportState> {
  const state = await requireSnapshot(db)
  if (state.status === 'completed') {
    throw new AppError(409, 'import_completed', 'La migración ya está cerrada')
  }
  return state
}

export async function setState(
  tx: Executor,
  patch: {
    status?: ImportState['status']
    snapshotAt?: string | null
    snapshotBy?: string | null
    completedAt?: string | null
    report?: Record<string, unknown>
  },
): Promise<void> {
  await tx.execute(sql`
    update legacy_import.state
    set
      status = coalesce(${patch.status ?? null}::text, status),
      snapshot_at = case
        when ${patch.snapshotAt !== undefined} then ${patch.snapshotAt ?? null}::timestamptz
        else snapshot_at
      end,
      snapshot_by = case
        when ${patch.snapshotBy !== undefined} then ${patch.snapshotBy ?? null}::uuid
        else snapshot_by
      end,
      completed_at = case
        when ${patch.completedAt !== undefined} then ${patch.completedAt ?? null}::timestamptz
        else completed_at
      end,
      report = coalesce(${patch.report ? JSON.stringify(patch.report) : null}::jsonb, report),
      updated_at = now()
    where id = true
  `)
}

export async function putIdMap(
  tx: Executor,
  input: {
    sourceTable: string
    sourceId: string
    targetTable: string
    targetId: string
  },
): Promise<void> {
  await tx.execute(sql`
    insert into legacy_import.id_map (source_table, source_id, target_table, target_id)
    values (${input.sourceTable}, ${input.sourceId}, ${input.targetTable}, ${input.targetId})
    on conflict (source_table, source_id, target_table)
    do update set target_id = excluded.target_id
  `)
}

export async function loadIdMap(
  db: Executor,
  sourceTable: string,
  targetTable: string,
): Promise<Map<string, string>> {
  const result = await db.execute(sql`
    select source_id, target_id from legacy_import.id_map
    where source_table = ${sourceTable} and target_table = ${targetTable}
  `)
  return new Map(
    (result.rows as Array<{ source_id: string; target_id: string }>).map(
      (row) => [row.source_id, row.target_id],
    ),
  )
}

export async function recordImportAudit(
  tx: Executor,
  actor: Actor,
  step: string,
  data: Record<string, unknown>,
): Promise<void> {
  await recordAudit(tx, {
    actorId: actor.id,
    entityType: 'legacy_import',
    entityId: step,
    action: 'executed',
    data,
  })
}

export async function markStep(
  tx: Executor,
  step: string,
  patch: {
    status?: string
    processed?: number
    total?: number
    details?: Record<string, unknown>
    startedAt?: boolean
    finishedAt?: boolean
  },
): Promise<void> {
  await tx.execute(sql`
    insert into legacy_import.step_runs (step, status)
    values (${step}, ${patch.status ?? 'pending'})
    on conflict (step) do nothing
  `)
  await tx.execute(sql`
    update legacy_import.step_runs
    set
      status = coalesce(${patch.status ?? null}::text, status),
      processed = coalesce(${patch.processed ?? null}::int, processed),
      total = coalesce(${patch.total ?? null}::int, total),
      details = coalesce(${patch.details ? JSON.stringify(patch.details) : null}::jsonb, details),
      started_at = case when ${patch.startedAt ?? false} then now() else started_at end,
      finished_at = case when ${patch.finishedAt ?? false} then now() else finished_at end,
      updated_at = now()
    where step = ${step}
  `)
}

export async function loadStepRuns(db: Executor) {
  const result = await db.execute(sql`
    select step, status, processed, total, details, started_at, finished_at, updated_at
    from legacy_import.step_runs order by step
  `)
  return result.rows.map((row) => {
    const value = row as {
      step: string
      status: string
      processed: number
      total: number
      details: Record<string, unknown>
      started_at: Date | string | null
      finished_at: Date | string | null
      updated_at: Date | string
    }
    return {
      step: value.step,
      status: value.status,
      processed: value.processed,
      total: value.total,
      details: value.details,
      startedAt: isoOrNull(value.started_at),
      finishedAt: isoOrNull(value.finished_at),
      updatedAt: isoOrNull(value.updated_at) ?? new Date().toISOString(),
    }
  })
}

export async function withStep(
  db: Database,
  step: string,
  total: number,
  run: (
    tx: Executor,
  ) => Promise<{ processed: number; details?: Record<string, unknown> }>,
): Promise<{ processed: number; details: Record<string, unknown> }> {
  await db.transaction(async (tx) => {
    await markStep(tx, step, { status: 'running', startedAt: true, total })
  })
  try {
    const result = await db.transaction(async (tx) => {
      const output = await run(tx)
      await markStep(tx, step, {
        status: 'completed',
        processed: output.processed,
        total,
        details: output.details,
        finishedAt: true,
      })
      return output
    })
    return { processed: result.processed, details: result.details ?? {} }
  } catch (error) {
    await db.transaction(async (tx) => {
      await markStep(tx, step, {
        status: 'failed',
        finishedAt: true,
      })
    })
    throw error
  }
}

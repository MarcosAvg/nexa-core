import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import {
  historicalBajaMediaIds,
  validOldDocuments,
  type LegacyRow,
} from './analysis.js'
import {
  ensureNotCompleted,
  loadRows,
  recordImportAudit,
  requireSnapshot,
} from './store.js'

export type ConflictDto = {
  id: string
  entityType: string
  sourceId: string
  code: string
  severity: string
  message: string
  context: Record<string, unknown>
  suggested: Record<string, unknown> | null
  resolution: Record<string, unknown> | null
  status: string
}

function missingFieldText(row: LegacyRow): string {
  const missing: string[] = []
  if (String(row.area ?? '').trim() === '') missing.push('área o equipo')
  if (String(row.position ?? '').trim() === '') missing.push('puesto o función')
  return missing.join(' y ')
}

async function insertConflict(
  tx: Executor,
  row: Record<string, unknown>,
): Promise<void> {
  const sourceId = String(row.id)
  await tx.execute(sql`
    insert into legacy_import.conflicts (
      entity_type, source_id, code, message, context, suggested
    ) values (
      'personnel', ${sourceId}, 'missing_area_position',
      ${`Falta ${missingFieldText(row)}`},
      ${JSON.stringify({
        firstName: row.first_name,
        lastName: row.last_name,
        employeeNumber: row.employee_no,
        areaTeam: row.area,
        position: row.position,
      })}::jsonb,
      ${JSON.stringify({
        areaTeam: 'No especificado',
        position: 'No especificado',
      })}::jsonb
    )
    on conflict (entity_type, source_id, code) do update
    set message = excluded.message,
        context = excluded.context,
        suggested = excluded.suggested
  `)
}

function countByStatus(
  rows: Record<string, unknown>[],
): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const row of rows) {
    const key = String(row.status ?? 'null')
    counts[key] = (counts[key] ?? 0) + 1
  }
  return counts
}

export async function diagnose(
  db: Database,
  actor: Actor,
): Promise<{
  summary: Record<string, unknown>
  pendingConflicts: number
}> {
  await ensureNotCompleted(db)
  await requireSnapshot(db)
  const personnel = await loadRows(db, 'personnel')
  const media = await loadRows(db, 'access_media')
  const assignments = await loadRows(db, 'access_assignments')
  const documents = await loadRows(db, 'signed_documents')
  const history = await loadRows(db, 'history_logs')
  const validDocs = validOldDocuments(documents, assignments)
  const baja = historicalBajaMediaIds(history)
  let missingCount = 0
  await db.transaction(async (tx) => {
    for (const row of personnel) {
      const area = String(row.area ?? '').trim()
      const position = String(row.position ?? '').trim()
      if (area !== '' && position !== '') continue
      missingCount += 1
      await insertConflict(tx, row)
    }
    await recordImportAudit(tx, actor, 'diagnose', {
      pendingConflicts: missingCount,
    })
  })
  return {
    summary: {
      personnel: personnel.length,
      personnelMissingFields: missingCount,
      media: media.length,
      mediaByStatus: countByStatus(media),
      assignments: assignments.length,
      assignmentByStatus: countByStatus(assignments),
      validDocuments: validDocs.length,
      orphanDocuments: documents.length - validDocs.length,
      historicalBajaMedia: baja.size,
      excluded: {
        provisionalAccess: true,
        historyLogsAsAudit: true,
        ticketFirmaResponsiva: 12,
      },
    },
    pendingConflicts: missingCount,
  }
}

export async function listConflicts(
  db: Database,
  status?: string,
): Promise<ConflictDto[]> {
  await requireSnapshot(db)
  const result = await db.execute(sql`
    select id, entity_type, source_id, code, severity, message, context,
      suggested, resolution, status
    from legacy_import.conflicts
    where ${status ? sql`status = ${status}` : sql`true`}
    order by entity_type, source_id
  `)
  return (
    result.rows as Array<{
      id: string
      entity_type: string
      source_id: string
      code: string
      severity: string
      message: string
      context: Record<string, unknown>
      suggested: Record<string, unknown> | null
      resolution: Record<string, unknown> | null
      status: string
    }>
  ).map((row) => ({
    id: row.id,
    entityType: row.entity_type,
    sourceId: row.source_id,
    code: row.code,
    severity: row.severity,
    message: row.message,
    context: row.context,
    suggested: row.suggested,
    resolution: row.resolution,
    status: row.status,
  }))
}

export type ResolveConflictsInput = {
  ids?: string[]
  all?: boolean
  action: 'resolve' | 'skip'
  resolution?: Record<string, string>
}

function mergedResolution(
  conflict: ConflictDto,
  extra: Record<string, string> | undefined,
): Record<string, unknown> {
  return { ...(conflict.suggested ?? {}), ...(extra ?? {}) }
}

function assertResolution(
  conflict: ConflictDto,
  merged: Record<string, unknown>,
): void {
  if (conflict.code !== 'missing_area_position') return
  if (
    String(merged.areaTeam ?? '').trim() === '' ||
    String(merged.position ?? '').trim() === ''
  ) {
    throw new AppError(
      422,
      'invalid_resolution',
      'Área y puesto deben tener un valor',
    )
  }
}

async function saveResolution(
  tx: Executor,
  actor: Actor,
  conflict: ConflictDto,
  input: ResolveConflictsInput,
): Promise<void> {
  const merged = mergedResolution(conflict, input.resolution)
  if (input.action === 'resolve') assertResolution(conflict, merged)
  await tx.execute(sql`
    update legacy_import.conflicts
    set status = ${input.action === 'skip' ? 'skipped' : 'resolved'},
        resolution = ${input.action === 'skip' ? null : JSON.stringify(merged)}::jsonb,
        resolved_by = ${actor.id},
        resolved_at = now()
    where id = ${conflict.id}
  `)
}

export async function resolveConflicts(
  db: Database,
  actor: Actor,
  input: ResolveConflictsInput,
): Promise<{ updated: number }> {
  await ensureNotCompleted(db)
  await requireSnapshot(db)
  const current = await listConflicts(db, 'pending')
  const targets = input.all
    ? current
    : current.filter((conflict) => input.ids?.includes(conflict.id))
  if (targets.length === 0) {
    throw new AppError(404, 'not_found', 'No hay conflictos pendientes')
  }
  await db.transaction(async (tx) => {
    for (const conflict of targets) {
      await saveResolution(tx, actor, conflict, input)
    }
    await recordImportAudit(tx, actor, 'conflicts_resolved', {
      action: input.action,
      updated: targets.length,
    })
  })
  return { updated: targets.length }
}

export async function conflictResolutionFor(
  db: Executor,
  personId: string,
): Promise<{ areaTeam: string; position: string } | null> {
  const result = await db.execute(sql`
    select resolution, status from legacy_import.conflicts
    where entity_type = 'personnel' and source_id = ${personId}
      and code = 'missing_area_position'
    limit 1
  `)
  const row = result.rows[0] as
    | {
        resolution: Record<string, unknown> | null
        status: string
      }
    | undefined
  if (!row) return null
  if (row.status !== 'resolved' || !row.resolution) {
    throw new AppError(
      409,
      'unresolved_conflict',
      'Hay conflictos de personal sin resolver',
    )
  }
  return {
    areaTeam: String(row.resolution.areaTeam ?? ''),
    position: String(row.resolution.position ?? ''),
  }
}

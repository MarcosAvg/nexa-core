import { sql } from 'drizzle-orm'
import { Client } from 'pg'

import type { Actor } from '../auth/authorization.js'
import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import {
  getState,
  recordImportAudit,
  setState,
  type SnapshotRow,
} from './store.js'

const SNAPSHOT_TABLES = [
  'profiles',
  'buildings',
  'floors',
  'special_accesses',
  'dependencies',
  'schedules',
  'personnel',
  'access_media_types',
  'access_media',
  'access_media_type_buildings',
  'access_assignments',
  'access_assignment_permissions',
  'document_templates',
  'signed_documents',
  'app_settings',
  'enlaces',
  'tickets',
  'history_logs',
] as const

function sourceIdFor(table: string, row: SnapshotRow): string {
  if (row.id !== null && row.id !== undefined) return String(row.id)
  if (row.key !== null && row.key !== undefined) return String(row.key)
  if (table === 'access_media_type_buildings') {
    return `${String(row.media_type_id)}:${String(row.building_id)}`
  }
  throw new Error(`No source key found for ${table}`)
}

function sourceClient(url: string): Client {
  return new Client({
    connectionString: url,
    application_name: 'nexa-legacy-import',
    connectionTimeoutMillis: 15_000,
    statement_timeout: 120_000,
  })
}

export async function testSourceConnection(url: string): Promise<{
  connected: boolean
  counts: Record<string, number>
}> {
  const client = sourceClient(url)
  await client.connect()
  try {
    await client.query('begin transaction read only')
    const counts: Record<string, number> = {}
    for (const table of SNAPSHOT_TABLES) {
      const result = await client.query<{ count: string }>(
        `select count(*)::text as count from public.${table}`,
      )
      counts[table] = Number(result.rows[0]?.count ?? 0)
    }
    await client.query('commit')
    return { connected: true, counts }
  } finally {
    await client.end()
  }
}

async function insertBatch(
  db: Database,
  table: string,
  rows: SnapshotRow[],
): Promise<void> {
  if (rows.length === 0) return
  const values = rows.map((row) => {
    const sourceId = sourceIdFor(table, row)
    return sql`(${table}, ${sourceId}, ${JSON.stringify(row)}::jsonb)`
  })
  await db.execute(sql`
    insert into legacy_import.snapshots (table_name, source_id, data)
    values ${sql.join(values, sql`, `)}
  `)
}

async function copyTable(
  source: Client,
  db: Database,
  table: string,
): Promise<number> {
  const result = await source.query<SnapshotRow>(
    `select * from public.${table}`,
  )
  const rows = result.rows
  const batchSize = 250
  for (let index = 0; index < rows.length; index += batchSize) {
    await insertBatch(db, table, rows.slice(index, index + batchSize))
  }
  return rows.length
}

export async function createSnapshot(
  db: Database,
  actor: Actor,
  sourceUrl: string,
): Promise<{ counts: Record<string, number>; snapshotAt: string }> {
  const state = await getState(db)
  if (state.status === 'importing' || state.status === 'completed') {
    throw new AppError(
      409,
      'snapshot_locked',
      'El snapshot ya no se puede reemplazar porque la importación inició',
    )
  }
  await db.execute(sql`delete from legacy_import.snapshots;`)
  await db.execute(sql`delete from legacy_import.conflicts;`)
  await db.execute(sql`delete from legacy_import.id_map;`)
  await db.execute(sql`delete from legacy_import.step_runs;`)
  await db.execute(sql`
    update legacy_import.state
    set status = 'idle', snapshot_at = null, snapshot_by = null, report = '{}'::jsonb
    where id = true
  `)

  const source = sourceClient(sourceUrl)
  await source.connect()
  const counts: Record<string, number> = {}
  try {
    await source.query('begin transaction read only')
    for (const table of SNAPSHOT_TABLES) {
      counts[table] = await copyTable(source, db, table)
    }
    await source.query('commit')
  } finally {
    await source.end()
  }
  const snapshotAt = new Date().toISOString()
  await db.transaction(async (tx) => {
    await setState(tx, {
      status: 'snapshot_ready',
      snapshotAt,
      snapshotBy: actor.id,
      report: { sourceCounts: counts },
    })
    await recordImportAudit(tx, actor, 'snapshot', { counts })
  })
  return { counts, snapshotAt }
}

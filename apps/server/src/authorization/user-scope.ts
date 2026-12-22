import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { notify } from '../notifications/emit.js'
import type { ScopeEntryInput } from './schemas.js'
import { requireUser } from './users.js'

export type ScopeEntries = { entries: ScopeEntryInput[] }

async function requireExistingTargets(
  db: Executor,
  table: 'location_nodes' | 'organizational_units',
  ids: string[],
): Promise<void> {
  if (ids.length === 0) return
  const rows = await db.execute(sql`
    select count(*)::int as count from public.${sql.raw(table)}
    where id in (
      select jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)::uuid
    )
  `)
  const count = (rows.rows[0] as { count: number } | undefined)?.count ?? 0
  if (count !== ids.length) {
    throw new AppError(
      422,
      'invalid_scope_target',
      'El alcance incluye un destino inexistente',
    )
  }
}

export async function getUserScope(
  db: Database,
  userId: string,
): Promise<ScopeEntries> {
  await requireUser(db, userId)
  const rows = await db.execute(sql`
    select location_node_id, organizational_unit_id
    from public.user_scope_assignments
    where user_id = ${userId}
    order by created_at, id
  `)
  const entries: ScopeEntryInput[] = []
  for (const row of rows.rows as {
    location_node_id: string | null
    organizational_unit_id: string | null
  }[]) {
    if (row.location_node_id) {
      entries.push({ kind: 'location', id: row.location_node_id })
    }
    if (row.organizational_unit_id) {
      entries.push({ kind: 'organizational', id: row.organizational_unit_id })
    }
  }
  return { entries }
}

function normalizeEntries(entries: ScopeEntryInput[]) {
  const unique = new Map<string, ScopeEntryInput>()
  for (const entry of entries) unique.set(`${entry.kind}:${entry.id}`, entry)
  const normalized = [...unique.values()]
  const locationIds = [
    ...new Set(
      normalized
        .filter((entry) => entry.kind === 'location')
        .map((entry) => entry.id),
    ),
  ]
  const organizationalIds = [
    ...new Set(
      normalized
        .filter((entry) => entry.kind === 'organizational')
        .map((entry) => entry.id),
    ),
  ]
  return { normalized, locationIds, organizationalIds }
}

export async function replaceUserScope(
  db: Database,
  actor: Actor,
  userId: string,
  entries: ScopeEntryInput[],
): Promise<ScopeEntries> {
  const { normalized, locationIds, organizationalIds } =
    normalizeEntries(entries)
  return db.transaction(async (tx) => {
    await requireUser(tx, userId)
    await requireExistingTargets(tx, 'location_nodes', locationIds)
    await requireExistingTargets(tx, 'organizational_units', organizationalIds)
    await tx.execute(
      sql`delete from public.user_scope_assignments where user_id = ${userId}`,
    )
    for (const entry of normalized) {
      await tx.execute(sql`
        insert into public.user_scope_assignments (
          user_id, location_node_id, organizational_unit_id
        ) values (
          ${userId},
          ${entry.kind === 'location' ? entry.id : null},
          ${entry.kind === 'organizational' ? entry.id : null}
        )
      `)
    }
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: 'user',
      entityId: userId,
      action: 'scope_updated',
      data: { entries: normalized },
    })
    await notify(tx, {
      userId,
      eventType: 'account.updated',
      resourceType: 'user',
      resourceId: userId,
    })
    return { entries: normalized }
  })
}

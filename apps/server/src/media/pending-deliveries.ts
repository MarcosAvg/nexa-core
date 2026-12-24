import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, locationScopeCondition } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { fuzzySearchCondition } from '../db/search.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import { toIsoTimestamp, toIsoTimestampOrNull } from '../http/time.js'
import type { AssignmentOrigin } from './assignments.js'
import type { PendingDeliveryQuery } from './schemas.js'

export type PendingDeliveryItem = {
  assignmentId: string
  mediaId: string
  identifier: string | null
  mediaTypeId: string
  mediaTypeName: string
  mediaTypeColor: string
  personId: string
  personName: string
  origin: AssignmentOrigin
  assignedAt: string
  programmedAt: string | null
  requiresProgramming: boolean
  requiresResponsiva: boolean
}

type PendingDeliveryRow = {
  assignment_id: string
  media_id: string
  identifier: string | null
  media_type_id: string
  media_type_name: string
  media_type_color: string
  person_id: string
  person_name: string
  origin: AssignmentOrigin
  assigned_at: Date
  programmed_at: Date | null
  requires_programming: boolean
  requires_responsiva: boolean
}

function pendingConditions(
  actorScope: Awaited<ReturnType<typeof loadScope>>,
  query: PendingDeliveryQuery,
): SQL {
  const conditions: SQL[] = [
    sql`ma.ended_at is null`,
    sql`ma.delivered_at is null`,
    sql`m.status = 'assigned'`,
  ]
  if (!actorScope.hasGlobalScope) {
    conditions.push(sql`
      exists (
        select 1 from public.media_type_buildings sp
        where sp.media_type_id = m.media_type_id
          and ${locationScopeCondition(actorScope, sql`sp.building_id`)}
      )
    `)
  }
  if (query.mediaTypeId) {
    conditions.push(sql`m.media_type_id = ${query.mediaTypeId}`)
  }
  if (query.origin) conditions.push(sql`ma.origin = ${query.origin}`)
  if (query.search) {
    const search = fuzzySearchCondition(
      [sql`m.identifier`, sql`p.first_name || ' ' || p.last_name`],
      query.search,
    )
    if (search) conditions.push(search)
  }
  return sql.join(conditions, sql` and `)
}

export async function listPendingDeliveries(
  db: Database,
  actor: Actor,
  query: PendingDeliveryQuery,
): Promise<PageResult<PendingDeliveryItem>> {
  const scope = await loadScope(db, actor)
  const where = pendingConditions(scope, query)
  const rows = await db.execute(sql`
    select ma.id as assignment_id, ma.origin, ma.assigned_at,
      ma.programmed_at, m.id as media_id, m.identifier,
      t.id as media_type_id, t.name as media_type_name,
      t.color as media_type_color, t.requires_programming,
      t.requires_responsiva, p.id as person_id,
      p.first_name || ' ' || p.last_name as person_name
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    join public.media_types t on t.id = m.media_type_id
    join public.personnel p on p.id = ma.person_id
    where ${where}
    order by ma.assigned_at asc, ma.id asc
    limit ${query.pageSize} offset ${offsetOf(query.page, query.pageSize)}
  `)
  const count = await db.execute(sql`
    select count(*)::int as total
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    join public.personnel p on p.id = ma.person_id
    where ${where}
  `)
  const total = (count.rows[0] as { total: number } | undefined)?.total ?? 0
  const items = (rows.rows as PendingDeliveryRow[]).map((row) => ({
    assignmentId: row.assignment_id,
    mediaId: row.media_id,
    identifier: row.identifier,
    mediaTypeId: row.media_type_id,
    mediaTypeName: row.media_type_name,
    mediaTypeColor: row.media_type_color,
    personId: row.person_id,
    personName: row.person_name,
    origin: row.origin,
    assignedAt: toIsoTimestamp(row.assigned_at),
    programmedAt: toIsoTimestampOrNull(row.programmed_at),
    requiresProgramming: row.requires_programming,
    requiresResponsiva: row.requires_responsiva,
  }))
  return pageResult(items, total, query)
}

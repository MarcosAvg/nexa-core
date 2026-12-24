import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, locationScopeCondition } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { fuzzySearchCondition } from '../db/search.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import {
  MEDIA_SELECT,
  toMediaDto,
  type MediaDto,
  type MediaRow,
} from './inventory.js'
import type { MediaListQuery } from './schemas.js'

export async function listAvailableMediaByType(
  db: Database,
  actor: Actor,
  mediaTypeId: string,
): Promise<MediaDto[]> {
  const scope = await loadScope(db, actor)
  const where = listConditions(scope, { status: 'available', mediaTypeId })
  const rows = await db.execute(sql`
    ${MEDIA_SELECT}
    where ${where}
    order by m.identifier nulls last, m.created_at desc, m.id
  `)
  return (rows.rows as MediaRow[]).map(toMediaDto)
}

type MediaFilters = Pick<
  MediaListQuery,
  'status' | 'mediaTypeId' | 'buildingId' | 'search' | 'organizationalUnitId'
>

function listConditions(
  actorScope: Awaited<ReturnType<typeof loadScope>>,
  query: MediaFilters,
): SQL {
  const conditions: SQL[] = [sql`true`]
  if (!actorScope.hasGlobalScope) {
    conditions.push(sql`
      exists (
        select 1 from public.media_type_buildings sp
        where sp.media_type_id = m.media_type_id
          and ${locationScopeCondition(actorScope, sql`sp.building_id`)}
      )
    `)
  }
  if (query.status) conditions.push(sql`m.status = ${query.status}`)
  if (query.mediaTypeId) {
    conditions.push(sql`m.media_type_id = ${query.mediaTypeId}`)
  }
  if (query.buildingId) {
    conditions.push(sql`
      exists (
        select 1 from public.media_type_buildings bp
        where bp.media_type_id = m.media_type_id
          and bp.building_id = ${query.buildingId}
      )
    `)
  }
  if (query.search) {
    const search = fuzzySearchCondition(
      [
        sql`m.identifier`,
        sql`(
          select sp.first_name || ' ' || sp.last_name
          from public.media_assignments sma
          join public.personnel sp on sp.id = sma.person_id
          where sma.media_id = m.id and sma.ended_at is null
          limit 1
        )`,
      ],
      query.search,
    )
    if (search) conditions.push(search)
  }
  if (query.organizationalUnitId) {
    conditions.push(sql`
      exists (
        select 1 from public.media_assignments uma
        join public.personnel up on up.id = uma.person_id
        where uma.media_id = m.id and uma.ended_at is null
          and up.organizational_unit_id = ${query.organizationalUnitId}
      )
    `)
  }
  return sql.join(conditions, sql` and `)
}

export async function findMediaByIdentifier(
  db: Database,
  actor: Actor,
  input: { identifier: string; mediaTypeId: string },
): Promise<MediaDto | null> {
  const scope = await loadScope(db, actor)
  const conditions: SQL[] = [
    sql`m.identifier = ${input.identifier}`,
    sql`m.media_type_id = ${input.mediaTypeId}`,
  ]
  if (!scope.hasGlobalScope) {
    conditions.push(sql`
      exists (
        select 1 from public.media_type_buildings sp
        where sp.media_type_id = m.media_type_id
          and ${locationScopeCondition(scope, sql`sp.building_id`)}
      )
    `)
  }
  const rows = await db.execute(sql`
    ${MEDIA_SELECT}
    where ${sql.join(conditions, sql` and `)}
    limit 1
  `)
  const row = rows.rows[0] as MediaRow | undefined
  return row ? toMediaDto(row) : null
}

export async function listMedia(
  db: Database,
  actor: Actor,
  query: MediaListQuery,
): Promise<PageResult<MediaDto>> {
  const scope = await loadScope(db, actor)
  const where = listConditions(scope, query)
  const rows = await db.execute(sql`
    ${MEDIA_SELECT}
    where ${where}
    order by m.identifier nulls last, m.created_at desc, m.id
    limit ${query.pageSize} offset ${offsetOf(query.page, query.pageSize)}
  `)
  const count = await db.execute(sql`
    select count(*)::int as total
    from public.access_media m
    where ${where}
  `)
  const total = (count.rows[0] as { total: number } | undefined)?.total ?? 0
  return pageResult((rows.rows as MediaRow[]).map(toMediaDto), total, query)
}

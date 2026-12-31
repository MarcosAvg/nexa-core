import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, mediaScopeCondition } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { valueIn } from '../db/filters.js'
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
  const where = listConditions(scope, {
    status: ['available'],
    mediaTypeId: [mediaTypeId],
  })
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

function mediaFilterConditions(query: MediaFilters): SQL[] {
  const conditions: SQL[] = []
  if (query.buildingId?.length) {
    conditions.push(sql`
      exists (
        select 1 from public.media_type_buildings bp
        where bp.media_type_id = m.media_type_id
          and ${valueIn(sql`bp.building_id`, query.buildingId)}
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
  if (query.organizationalUnitId?.length) {
    conditions.push(sql`
      exists (
        select 1 from public.media_assignments uma
        join public.personnel up on up.id = uma.person_id
        where uma.media_id = m.id and uma.ended_at is null
          and ${valueIn(sql`up.organizational_unit_id`, query.organizationalUnitId)}
      )
    `)
  }
  return conditions
}

function listConditions(
  actorScope: Awaited<ReturnType<typeof loadScope>>,
  query: MediaFilters,
): SQL {
  const conditions: SQL[] = [mediaScopeCondition(actorScope, sql`m.id`)]
  if (query.status?.length) {
    conditions.push(valueIn(sql`m.status`, query.status))
  }
  if (query.mediaTypeId?.length) {
    conditions.push(valueIn(sql`m.media_type_id`, query.mediaTypeId))
  }
  conditions.push(...mediaFilterConditions(query))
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
  conditions.push(mediaScopeCondition(scope, sql`m.id`))
  const rows = await db.execute(sql`
    ${MEDIA_SELECT}
    where ${sql.join(conditions, sql` and `)}
    limit 1
  `)
  const row = rows.rows[0] as MediaRow | undefined
  return row ? toMediaDto(row) : null
}

export async function loadFilteredMedia(
  db: Database,
  actor: Actor,
  query: MediaFilters,
): Promise<MediaDto[]> {
  const scope = await loadScope(db, actor)
  const rows = await db.execute(sql`
    ${MEDIA_SELECT}
    where ${listConditions(scope, query)}
    order by m.identifier nulls last, m.created_at desc, m.id
  `)
  return (rows.rows as MediaRow[]).map(toMediaDto)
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

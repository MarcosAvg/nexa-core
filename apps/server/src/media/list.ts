import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, locationScopeCondition } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import {
  MEDIA_SELECT,
  toMediaDto,
  type MediaDto,
  type MediaRow,
} from './inventory.js'
import type { MediaListQuery } from './schemas.js'

function listConditions(
  actorScope: Awaited<ReturnType<typeof loadScope>>,
  query: MediaListQuery,
): SQL {
  const conditions: SQL[] = [sql`true`]
  if (!actorScope.hasGlobalScope) {
    conditions.push(sql`
      exists (
        select 1 from public.media_type_access_nodes sp
        where sp.media_type_id = m.media_type_id
          and ${locationScopeCondition(actorScope, sql`sp.location_node_id`)}
      )
    `)
  }
  if (query.status) conditions.push(sql`m.status = ${query.status}`)
  if (query.mediaTypeId) {
    conditions.push(sql`m.media_type_id = ${query.mediaTypeId}`)
  }
  if (query.buildingNodeId) {
    conditions.push(sql`
      exists (
        select 1 from public.media_type_access_nodes bp
        where bp.media_type_id = m.media_type_id
          and bp.location_node_id in (
            with recursive tree as (
              select id from public.location_nodes where id = ${query.buildingNodeId}
              union
              select n.id from public.location_nodes n
              join tree t on n.parent_id = t.id
            )
            select id from tree
          )
      )
    `)
  }
  return sql.join(conditions, sql` and `)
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

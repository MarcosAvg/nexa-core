import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { ticketScopeCondition } from './repository.js'

export type TicketMetricsDto = {
  total: number
  byStatus: Record<string, number>
  byType: Record<string, number>
  avgResolutionSeconds: number | null
  avgActiveAgeSeconds: number | null
}

type CountRow = {
  status: string
  type: string
  count: number
}

type TimeRow = {
  avg_resolution: number | null
  avg_active: number | null
}

export async function getTicketMetrics(
  db: Database,
  actor: Actor,
  filter?: SQL,
): Promise<TicketMetricsDto> {
  const scope = await loadScope(db, actor)
  const scopeWhere = ticketScopeCondition(actor, scope)
  const where = filter ? sql`${scopeWhere} and ${filter}` : scopeWhere
  const grouped = await db.execute(sql`
    select t.status, t.type, count(*)::int as count
    from public.tickets t
    where ${where}
    group by t.status, t.type
  `)
  const byStatus: Record<string, number> = {}
  const byType: Record<string, number> = {}
  let total = 0
  for (const row of grouped.rows as CountRow[]) {
    byStatus[row.status] = (byStatus[row.status] ?? 0) + row.count
    byType[row.type] = (byType[row.type] ?? 0) + row.count
    total += row.count
  }
  const times = await db.execute(sql`
    select
      avg(extract(epoch from (t.updated_at - t.created_at)))
        filter (where t.status = 'resolved')::float as avg_resolution,
      avg(extract(epoch from (now() - t.created_at)))
        filter (where t.status in ('open', 'in_progress', 'paused'))::float as avg_active
    from public.tickets t
    where ${where}
  `)
  const timeRow = times.rows[0] as TimeRow | undefined
  return {
    total,
    byStatus,
    byType,
    avgResolutionSeconds: timeRow?.avg_resolution ?? null,
    avgActiveAgeSeconds: timeRow?.avg_active ?? null,
  }
}

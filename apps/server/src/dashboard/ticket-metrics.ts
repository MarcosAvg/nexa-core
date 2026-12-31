import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { getTicketMetrics, type TicketMetricsDto } from '../tickets/metrics.js'
import { ticketScopeCondition } from '../tickets/repository.js'
import type { TicketDashboardFilters } from './schemas.js'

export type TicketDashboardDto = TicketMetricsDto & {
  byOutcome: Record<string, number>
  active: {
    open: number
    inProgress: number
    paused: number
    mine: number
    aging: {
      underOneDay: number
      oneToThreeDays: number
      threeToSevenDays: number
      overSevenDays: number
    }
  }
}

async function activeCounts(
  db: Database,
  where: SQL,
  actorId: string,
): Promise<TicketDashboardDto['active']> {
  const result = await db.execute(sql`
    select
      count(*) filter (where t.status = 'open')::int as open,
      count(*) filter (where t.status = 'in_progress')::int as in_progress,
      count(*) filter (where t.status = 'paused')::int as paused,
      count(*) filter (
        where t.status = 'in_progress' and t.attending_by = ${actorId}
      )::int as mine,
      count(*) filter (
        where now() - t.created_at < interval '1 day'
      )::int as under_one_day,
      count(*) filter (
        where now() - t.created_at >= interval '1 day'
          and now() - t.created_at < interval '3 days'
      )::int as one_to_three_days,
      count(*) filter (
        where now() - t.created_at >= interval '3 days'
          and now() - t.created_at < interval '7 days'
      )::int as three_to_seven_days,
      count(*) filter (
        where now() - t.created_at >= interval '7 days'
      )::int as over_seven_days
    from public.tickets t
    where t.status in ('open', 'in_progress', 'paused') and ${where}
  `)
  const row = (result.rows[0] ?? {}) as Record<string, number>
  const value = (key: string) => Number(row[key] ?? 0)
  return {
    open: value('open'),
    inProgress: value('in_progress'),
    paused: value('paused'),
    mine: value('mine'),
    aging: {
      underOneDay: value('under_one_day'),
      oneToThreeDays: value('one_to_three_days'),
      threeToSevenDays: value('three_to_seven_days'),
      overSevenDays: value('over_seven_days'),
    },
  }
}

async function outcomeCounts(db: Database, where: SQL) {
  const result = await db.execute(sql`
    select t.resolution_outcome as outcome, count(*)::int as count
    from public.tickets t
    where t.resolution_outcome is not null and ${where}
    group by t.resolution_outcome
  `)
  const byOutcome: Record<string, number> = {}
  for (const item of result.rows as { outcome: string; count: number }[]) {
    byOutcome[item.outcome] = item.count
  }
  return byOutcome
}

function activeAgeFilter(
  age: NonNullable<TicketDashboardFilters['activeAge']>,
): SQL {
  const active = sql`t.status in ('open', 'in_progress', 'paused')`
  if (age === 'under_1d') {
    return sql`(${active} and now() - t.created_at < interval '1 day')`
  }
  if (age === '1_3d') {
    return sql`(${active} and now() - t.created_at >= interval '1 day' and now() - t.created_at < interval '3 days')`
  }
  if (age === '3_7d') {
    return sql`(${active} and now() - t.created_at >= interval '3 days' and now() - t.created_at < interval '7 days')`
  }
  return sql`(${active} and now() - t.created_at >= interval '7 days')`
}

function ticketFilter(filters: TicketDashboardFilters): SQL | null {
  const conditions: SQL[] = []
  if (filters.status) conditions.push(sql`t.status = ${filters.status}`)
  if (filters.type) conditions.push(sql`t.type = ${filters.type}`)
  if (filters.outcome) {
    conditions.push(sql`t.resolution_outcome = ${filters.outcome}`)
  }
  if (filters.activeAge) {
    conditions.push(activeAgeFilter(filters.activeAge))
  }
  return conditions.length > 0 ? sql.join(conditions, sql` and `) : null
}

export async function getTicketDashboard(
  db: Database,
  actor: Actor,
  filters: TicketDashboardFilters = {},
): Promise<TicketDashboardDto> {
  const scope = await loadScope(db, actor)
  const scopeWhere = ticketScopeCondition(actor, scope)
  const filter = ticketFilter(filters)
  const where = filter ? sql`${scopeWhere} and ${filter}` : scopeWhere
  const [metrics, active, byOutcome] = await Promise.all([
    getTicketMetrics(db, actor, filter ?? undefined),
    activeCounts(db, where, actor.id),
    outcomeCounts(db, where),
  ])
  return { ...metrics, byOutcome, active }
}

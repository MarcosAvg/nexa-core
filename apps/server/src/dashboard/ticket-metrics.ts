import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { getTicketMetrics, type TicketMetricsDto } from '../tickets/metrics.js'
import { ticketScopeCondition } from '../tickets/repository.js'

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

export async function getTicketDashboard(
  db: Database,
  actor: Actor,
): Promise<TicketDashboardDto> {
  const scope = await loadScope(db, actor)
  const where = ticketScopeCondition(actor, scope)
  const [metrics, active, byOutcome] = await Promise.all([
    getTicketMetrics(db, actor),
    activeCounts(db, where, actor.id),
    outcomeCounts(db, where),
  ])
  return { ...metrics, byOutcome, active }
}

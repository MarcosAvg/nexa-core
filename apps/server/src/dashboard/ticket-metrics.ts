import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { toIsoTimestamp } from '../http/time.js'
import { getTicketMetrics, type TicketMetricsDto } from '../tickets/metrics.js'
import { ticketScopeCondition } from '../tickets/repository.js'

type TicketRecentDto = {
  id: string
  type: string
  status: string
  createdAt: string
  updatedAt: string
}

type RequestedTicketMetricsDto = {
  total: number
  active: number
  byStatus: Record<string, number>
  byType: Record<string, number>
  byOutcome: Record<string, number>
  avgResolutionSeconds: number | null
  recent: TicketRecentDto[]
}

export type TicketDashboardDto = TicketMetricsDto & {
  byOutcome: Record<string, number>
  active: {
    open: number
    inProgress: number
    paused: number
    aging: {
      underOneDay: number
      oneToThreeDays: number
      threeToSevenDays: number
      overSevenDays: number
    }
  }
  mine: {
    requested: RequestedTicketMetricsDto
    attending: { active: number; inProgress: number; paused: number }
  }
}

const ACTIVE_STATUSES = new Set(['open', 'in_progress', 'paused'])

async function activeCounts(
  db: Database,
  where: SQL,
): Promise<TicketDashboardDto['active']> {
  const result = await db.execute(sql`
    select
      count(*) filter (where t.status = 'open')::int as open,
      count(*) filter (where t.status = 'in_progress')::int as in_progress,
      count(*) filter (where t.status = 'paused')::int as paused,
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

async function requestedGroups(
  db: Database,
  actorId: string,
): Promise<{
  byStatus: Record<string, number>
  byType: Record<string, number>
}> {
  const result = await db.execute(sql`
    select t.status, t.type, count(*)::int as count
    from public.tickets t
    where t.requester_id = ${actorId}
    group by t.status, t.type
  `)
  const byStatus: Record<string, number> = {}
  const byType: Record<string, number> = {}
  for (const row of result.rows as Array<{
    status: string
    type: string
    count: number
  }>) {
    byStatus[row.status] = (byStatus[row.status] ?? 0) + row.count
    byType[row.type] = (byType[row.type] ?? 0) + row.count
  }
  return { byStatus, byType }
}

async function requestedOutcomes(
  db: Database,
  actorId: string,
): Promise<Record<string, number>> {
  const result = await db.execute(sql`
    select t.resolution_outcome as outcome, count(*)::int as count
    from public.tickets t
    where t.requester_id = ${actorId}
      and t.resolution_outcome is not null
    group by t.resolution_outcome
  `)
  const byOutcome: Record<string, number> = {}
  for (const row of result.rows as Array<{ outcome: string; count: number }>) {
    byOutcome[row.outcome] = row.count
  }
  return byOutcome
}

async function requestedAverageResolution(
  db: Database,
  actorId: string,
): Promise<number | null> {
  const result = await db.execute(sql`
    select avg(extract(epoch from (t.updated_at - t.created_at)))
      filter (where t.status = 'resolved')::float as avg_resolution
    from public.tickets t
    where t.requester_id = ${actorId}
  `)
  const row = result.rows[0] as { avg_resolution: number | null } | undefined
  return row?.avg_resolution ?? null
}

async function recentRequested(
  db: Database,
  actorId: string,
): Promise<TicketRecentDto[]> {
  const result = await db.execute(sql`
    select t.id, t.type, t.status, t.created_at, t.updated_at
    from public.tickets t
    where t.requester_id = ${actorId}
    order by t.created_at desc, t.id
    limit 5
  `)
  const rows = result.rows as Array<{
    id: string
    type: string
    status: string
    created_at: Date | string
    updated_at: Date | string
  }>
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    status: row.status,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
  }))
}

async function requestedMetrics(
  db: Database,
  actorId: string,
): Promise<RequestedTicketMetricsDto> {
  const [groups, byOutcome, avgResolutionSeconds, recent] = await Promise.all([
    requestedGroups(db, actorId),
    requestedOutcomes(db, actorId),
    requestedAverageResolution(db, actorId),
    recentRequested(db, actorId),
  ])
  const total = Object.values(groups.byStatus).reduce(
    (sum, count) => sum + count,
    0,
  )
  const active = Object.entries(groups.byStatus)
    .filter(([status]) => ACTIVE_STATUSES.has(status))
    .reduce((sum, [, count]) => sum + count, 0)
  return {
    total,
    active,
    byStatus: groups.byStatus,
    byType: groups.byType,
    byOutcome,
    avgResolutionSeconds,
    recent,
  }
}

async function attendingMetrics(
  db: Database,
  actorId: string,
): Promise<TicketDashboardDto['mine']['attending']> {
  const result = await db.execute(sql`
    select
      count(*) filter (where t.status = 'in_progress')::int as in_progress,
      count(*) filter (where t.status = 'paused')::int as paused
    from public.tickets t
    where t.attending_by = ${actorId}
      and t.status in ('in_progress', 'paused')
  `)
  const row = (result.rows[0] ?? {}) as Record<string, number>
  const inProgress = Number(row.in_progress ?? 0)
  const paused = Number(row.paused ?? 0)
  return { active: inProgress + paused, inProgress, paused }
}

export async function getTicketDashboard(
  db: Database,
  actor: Actor,
): Promise<TicketDashboardDto> {
  const scope = await loadScope(db, actor)
  const where = ticketScopeCondition(actor, scope)
  const [metrics, active, byOutcome, requested, attending] = await Promise.all([
    getTicketMetrics(db, actor),
    activeCounts(db, where),
    outcomeCounts(db, where),
    requestedMetrics(db, actor.id),
    attendingMetrics(db, actor.id),
  ])
  return {
    ...metrics,
    byOutcome,
    active,
    mine: { requested, attending },
  }
}

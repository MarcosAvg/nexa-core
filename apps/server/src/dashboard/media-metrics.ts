import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaScopeCondition,
  mediaTypeScopeCondition,
  personnelScopeCondition,
  type Scope,
} from '../authorization/scope.js'
import type { Database } from '../db/client.js'

type StatusCounts = {
  available: number
  assigned: number
  delivered: number
  blocked: number
  retired: number
}

export type MediaDashboardDto = {
  stock: StatusCounts & { total: number }
  byType: Array<
    StatusCounts & {
      mediaTypeId: string
      name: string
      color: string | null
      total: number
      requiredPeople: number
      readyPeople: number
      pendingPeople: number
    }
  >
  pendingDeliveries: {
    total: number
    pendingProgramming: number
    pendingResponsiva: number
  }
}

function emptyCounts(): StatusCounts {
  return { available: 0, assigned: 0, delivered: 0, blocked: 0, retired: 0 }
}

function applyStatusCounts(
  target: StatusCounts,
  row: Partial<Record<string, string | number | null>>,
) {
  for (const status of Object.keys(emptyCounts()) as (keyof StatusCounts)[]) {
    target[status] = Number(row[status] ?? 0)
  }
}

async function stockTotals(db: Database, scope: Scope) {
  const result = await db.execute(sql`
    select m.status, count(*)::int as count
    from public.access_media m
    where ${mediaScopeCondition(scope, sql`m.id`)}
    group by m.status
  `)
  const totals = { ...emptyCounts(), total: 0 }
  for (const row of result.rows as {
    status: keyof StatusCounts
    count: number
  }[]) {
    totals[row.status] = row.count
    totals.total += row.count
  }
  return totals
}

function personnelScope(scope: Scope): SQL {
  return personnelScopeCondition(
    scope,
    sql`p.building_id`,
    sql`p.organizational_unit_id`,
  )
}

const TYPE_COVERAGE_SQL = sql`
    required as (
      select pfa.media_type_id, count(distinct pfa.person_id)::int as required_people
      from public.person_floor_access pfa
      join scoped_people sp on sp.id = pfa.person_id
      group by pfa.media_type_id
    ),
    ready as (
      select pfa.media_type_id, count(distinct pfa.person_id)::int as ready_people
      from public.person_floor_access pfa
      join scoped_people sp on sp.id = pfa.person_id
      join public.media_assignments ma
        on ma.person_id = pfa.person_id and ma.ended_at is null
      join public.access_media m
        on m.id = ma.media_id
        and m.media_type_id = pfa.media_type_id
        and m.status = 'delivered'
      join public.media_types mtr on mtr.id = m.media_type_id
      where not mtr.requires_programming or ma.programmed_at is not null
      group by pfa.media_type_id
    ),
    pending as (
      select pfa.media_type_id, count(distinct pfa.person_id)::int as pending_people
      from public.person_floor_access pfa
      join scoped_people sp on sp.id = pfa.person_id
      join public.media_assignments ma
        on ma.person_id = pfa.person_id
        and ma.ended_at is null
        and ma.delivered_at is null
      join public.access_media m
        on m.id = ma.media_id
        and m.media_type_id = pfa.media_type_id
        and m.status = 'assigned'
      where not exists (
        select 1
        from public.media_assignments rma
        join public.access_media rm on rm.id = rma.media_id
        join public.media_types rmt on rmt.id = rm.media_type_id
        where rma.person_id = pfa.person_id
          and rma.ended_at is null
          and rm.media_type_id = pfa.media_type_id
          and rm.status = 'delivered'
          and (not rmt.requires_programming or rma.programmed_at is not null)
      )
      group by pfa.media_type_id
    )
`

function toTypeRow(row: Record<string, string | number | null>) {
  const counts = emptyCounts()
  applyStatusCounts(counts, row)
  return {
    mediaTypeId: String(row.media_type_id),
    name: String(row.name),
    color: row.color == null ? null : String(row.color),
    ...counts,
    total: Number(row.total ?? 0),
    requiredPeople: Number(row.required_people ?? 0),
    readyPeople: Number(row.ready_people ?? 0),
    pendingPeople: Number(row.pending_people ?? 0),
  }
}

async function typeRows(db: Database, scope: Scope) {
  const peopleWhere = personnelScope(scope)
  const result = await db.execute(sql`
    with scoped_people as (
      select p.id
      from public.personnel p
      where p.administrative_status = 'active' and ${peopleWhere}
    ),
    ${TYPE_COVERAGE_SQL}
    select mt.id as media_type_id, mt.name, mt.color,
      count(m.id) filter (where m.status = 'available')::int as available,
      count(m.id) filter (where m.status = 'assigned')::int as assigned,
      count(m.id) filter (where m.status = 'delivered')::int as delivered,
      count(m.id) filter (where m.status = 'blocked')::int as blocked,
      count(m.id) filter (where m.status = 'retired')::int as retired,
      count(m.id)::int as total,
      coalesce(req.required_people, 0)::int as required_people,
      coalesce(rdy.ready_people, 0)::int as ready_people,
      coalesce(pen.pending_people, 0)::int as pending_people
    from public.media_types mt
    left join public.access_media m
      on m.media_type_id = mt.id
      and ${mediaScopeCondition(scope, sql`m.id`)}
    left join required req on req.media_type_id = mt.id
    left join ready rdy on rdy.media_type_id = mt.id
    left join pending pen on pen.media_type_id = mt.id
    where ${mediaTypeScopeCondition(scope, sql`mt.id`)}
    group by mt.id, mt.name, mt.color, mt.sort_order,
      req.required_people, rdy.ready_people, pen.pending_people
    order by mt.sort_order nulls last, mt.name
  `)
  return (result.rows as Array<Record<string, string | number | null>>).map(
    toTypeRow,
  )
}

async function pendingDeliveries(db: Database, scope: Scope) {
  const result = await db.execute(sql`
    select
      count(*)::int as total,
      count(*) filter (
        where mt.requires_programming and ma.programmed_at is null
      )::int as pending_programming,
      count(*) filter (
        where mt.requires_responsiva and not exists (
          select 1 from public.signed_documents sd
          where sd.assignment_id = ma.id
        )
      )::int as pending_responsiva
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    join public.media_types mt on mt.id = m.media_type_id
    join public.personnel p on p.id = ma.person_id
    where ma.ended_at is null
      and ma.delivered_at is null
      and m.status = 'assigned'
      and p.administrative_status = 'active'
      and ${personnelScope(scope)}
  `)
  const row = result.rows[0] as
    | {
        total: number
        pending_programming: number
        pending_responsiva: number
      }
    | undefined
  return {
    total: row?.total ?? 0,
    pendingProgramming: row?.pending_programming ?? 0,
    pendingResponsiva: row?.pending_responsiva ?? 0,
  }
}

export async function getMediaDashboard(
  db: Database,
  actor: Actor,
): Promise<MediaDashboardDto> {
  const scope = await loadScope(db, actor)
  const [stock, byType, pending] = await Promise.all([
    stockTotals(db, scope),
    typeRows(db, scope),
    pendingDeliveries(db, scope),
  ])
  return { stock, byType, pendingDeliveries: pending }
}

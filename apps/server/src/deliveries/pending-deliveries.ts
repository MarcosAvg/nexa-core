import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, personnelScopeCondition } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { valueIn } from '../db/filters.js'
import { fuzzySearchCondition } from '../db/search.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import { toIsoTimestamp, toIsoTimestampOrNull } from '../http/time.js'
import type { AssignmentOrigin } from '../media/assignments.js'
import { shortTime } from '../personnel/repository.js'
import type { PendingDeliveriesQuery } from './schemas.js'

type PendingDeliveryEntry = {
  assignmentId: string
  mediaId: string
  identifier: string | null
  mediaTypeId: string
  mediaTypeName: string
  mediaTypeColor: string
  origin: AssignmentOrigin
  assignedAt: string
  programmedAt: string | null
  requiresProgramming: boolean
  requiresResponsiva: boolean
}

export type PendingDeliveryPerson = {
  personId: string
  personName: string
  employeeNumber: string | null
  organizationalUnitId: string | null
  unitName: string | null
  position: string
  areaTeam: string
  email: string | null
  buildingName: string | null
  floorName: string | null
  scheduleStartTime: string
  scheduleEndTime: string
  pendingCount: number
  deliveries: PendingDeliveryEntry[]
}

type PersonRow = {
  person_id: string
  first_name: string
  last_name: string
  employee_number: string | null
  organizational_unit_id: string | null
  unit_name: string | null
  position: string
  area_team: string
  email: string | null
  building_name: string | null
  floor_name: string | null
  schedule_start_time: string
  schedule_end_time: string
  pending_count: number
}

type DeliveryRow = {
  person_id: string
  assignment_id: string
  media_id: string
  identifier: string | null
  media_type_id: string
  media_type_name: string
  media_type_color: string
  origin: AssignmentOrigin
  assigned_at: Date
  programmed_at: Date | null
  requires_programming: boolean
  requires_responsiva: boolean
}

function pushPersonFilters(
  conditions: SQL[],
  query: PendingDeliveriesQuery,
): void {
  if (query.organizationalUnitId?.length) {
    conditions.push(
      valueIn(sql`p.organizational_unit_id`, query.organizationalUnitId),
    )
  }
  if (query.buildingId?.length) {
    conditions.push(valueIn(sql`p.building_id`, query.buildingId))
  }
  if (query.baseFloorId?.length) {
    conditions.push(valueIn(sql`p.base_floor_id`, query.baseFloorId))
  }
}

type PendingStep = 'program' | 'responsiva' | 'deliver'

function stepCondition(step: PendingStep): SQL {
  const needsProgramming = sql`(t.requires_programming and ma.programmed_at is null)`
  if (step === 'program') return needsProgramming
  if (step === 'responsiva') {
    return sql`not ${needsProgramming} and t.requires_responsiva`
  }
  return sql`not ${needsProgramming} and not t.requires_responsiva`
}

function pushMediaConditions(
  conditions: SQL[],
  query: PendingDeliveriesQuery,
): void {
  if (query.mediaTypeId?.length) {
    conditions.push(valueIn(sql`m.media_type_id`, query.mediaTypeId))
  }
  if (query.origin?.length) {
    conditions.push(valueIn(sql`ma.origin`, query.origin))
  }
  if (query.step?.length) {
    conditions.push(
      sql`(${sql.join(query.step.map(stepCondition), sql` or `)})`,
    )
  }
  if (query.search) {
    const search = fuzzySearchCondition(
      [
        sql`p.first_name || ' ' || p.last_name`,
        sql`p.employee_number`,
        sql`m.identifier`,
      ],
      query.search,
    )
    if (search) conditions.push(search)
  }
}

function pendingConditions(
  actorScope: Awaited<ReturnType<typeof loadScope>>,
  query: PendingDeliveriesQuery,
): SQL {
  const conditions: SQL[] = [
    sql`ma.ended_at is null`,
    sql`ma.delivered_at is null`,
    sql`m.status = 'assigned'`,
    sql`p.administrative_status = 'active'`,
    personnelScopeCondition(
      actorScope,
      sql`p.building_id`,
      sql`p.organizational_unit_id`,
    ),
  ]
  pushMediaConditions(conditions, query)
  pushPersonFilters(conditions, query)
  return sql.join(conditions, sql` and `)
}

const PERSON_PAGE_SELECT = sql`
  select p.id as person_id, p.first_name, p.last_name,
    p.employee_number, p.email, p.position, p.area_team,
    p.schedule_start_time::text as schedule_start_time,
    p.schedule_end_time::text as schedule_end_time,
    p.organizational_unit_id,
    u.name as unit_name, b.name as building_name, f.name as floor_name,
    count(distinct ma.id)::int as pending_count
  from public.media_assignments ma
  join public.access_media m on m.id = ma.media_id
  join public.media_types t on t.id = m.media_type_id
  join public.personnel p on p.id = ma.person_id
  left join public.organizational_units u
    on u.id = p.organizational_unit_id
  left join public.buildings b on b.id = p.building_id
  left join public.floors f on f.id = p.base_floor_id
`

const PERSON_GROUP_BY = sql`
  group by p.id, p.first_name, p.last_name, p.employee_number, p.email,
    p.position, p.area_team, p.schedule_start_time, p.schedule_end_time,
    p.organizational_unit_id, u.name, b.name, f.name
  order by min(ma.assigned_at) asc, p.id asc
`

async function listPersonPage(
  db: Database,
  where: SQL,
  query: PendingDeliveriesQuery,
): Promise<PersonRow[]> {
  const rows = await db.execute(sql`
    ${PERSON_PAGE_SELECT}
    where ${where}
    ${PERSON_GROUP_BY}
    limit ${query.pageSize} offset ${offsetOf(query.page, query.pageSize)}
  `)
  return rows.rows as PersonRow[]
}

async function listAllPersons(db: Database, where: SQL): Promise<PersonRow[]> {
  const rows = await db.execute(sql`
    ${PERSON_PAGE_SELECT}
    where ${where}
    ${PERSON_GROUP_BY}
  `)
  return rows.rows as PersonRow[]
}

async function listDeliveries(
  db: Database,
  where: SQL,
  personIds: string[],
): Promise<DeliveryRow[]> {
  const rows = await db.execute(sql`
    select p.id as person_id, ma.id as assignment_id,
      ma.origin, ma.assigned_at, ma.programmed_at,
      m.id as media_id, m.identifier,
      t.id as media_type_id, t.name as media_type_name,
      t.color as media_type_color, t.requires_programming,
      t.requires_responsiva
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    join public.media_types t on t.id = m.media_type_id
    join public.personnel p on p.id = ma.person_id
    where ${where}
      and p.id in (
        select jsonb_array_elements_text(${JSON.stringify(personIds)}::jsonb)::uuid
      )
    order by ma.assigned_at asc, ma.id asc
  `)
  return rows.rows as DeliveryRow[]
}

function toDeliveryEntry(row: DeliveryRow): PendingDeliveryEntry {
  return {
    assignmentId: row.assignment_id,
    mediaId: row.media_id,
    identifier: row.identifier,
    mediaTypeId: row.media_type_id,
    mediaTypeName: row.media_type_name,
    mediaTypeColor: row.media_type_color,
    origin: row.origin,
    assignedAt: toIsoTimestamp(row.assigned_at),
    programmedAt: toIsoTimestampOrNull(row.programmed_at),
    requiresProgramming: row.requires_programming,
    requiresResponsiva: row.requires_responsiva,
  }
}

function toPendingPerson(
  person: PersonRow,
  deliveries: PendingDeliveryEntry[],
): PendingDeliveryPerson {
  return {
    personId: person.person_id,
    personName: `${person.first_name} ${person.last_name}`,
    employeeNumber: person.employee_number,
    organizationalUnitId: person.organizational_unit_id,
    unitName: person.unit_name,
    position: person.position,
    areaTeam: person.area_team,
    email: person.email,
    buildingName: person.building_name,
    floorName: person.floor_name,
    scheduleStartTime: shortTime(person.schedule_start_time),
    scheduleEndTime: shortTime(person.schedule_end_time),
    pendingCount: person.pending_count,
    deliveries,
  }
}

async function resolvePendingPeople(
  db: Database,
  where: SQL,
  people: PersonRow[],
): Promise<PendingDeliveryPerson[]> {
  if (people.length === 0) return []
  const rows = await listDeliveries(
    db,
    where,
    people.map((person) => person.person_id),
  )
  const deliveriesByPerson = new Map<string, PendingDeliveryEntry[]>()
  for (const row of rows) {
    const list = deliveriesByPerson.get(row.person_id) ?? []
    list.push(toDeliveryEntry(row))
    deliveriesByPerson.set(row.person_id, list)
  }
  return people.map((person) =>
    toPendingPerson(person, deliveriesByPerson.get(person.person_id) ?? []),
  )
}

export async function loadFilteredPendingDeliveries(
  db: Database,
  actor: Actor,
  query: PendingDeliveriesQuery,
): Promise<PendingDeliveryPerson[]> {
  const scope = await loadScope(db, actor)
  const where = pendingConditions(scope, query)
  const people = await listAllPersons(db, where)
  return resolvePendingPeople(db, where, people)
}

export async function listPendingDeliveries(
  db: Database,
  actor: Actor,
  query: PendingDeliveriesQuery,
): Promise<PageResult<PendingDeliveryPerson>> {
  const scope = await loadScope(db, actor)
  const where = pendingConditions(scope, query)
  const count = await db.execute(sql`
    select count(distinct p.id)::int as total
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    join public.media_types t on t.id = m.media_type_id
    join public.personnel p on p.id = ma.person_id
    where ${where}
  `)
  const total = (count.rows[0] as { total: number } | undefined)?.total ?? 0
  const people = await listPersonPage(db, where, query)
  const items = await resolvePendingPeople(db, where, people)
  return pageResult(items, total, query)
}

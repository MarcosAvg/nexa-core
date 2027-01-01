import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  personnelScopeCondition,
  type Scope,
} from '../authorization/scope.js'
import type { Database } from '../db/client.js'

export type PersonnelDashboardDto = {
  total: number
  byAdministrativeStatus: {
    active: number
    blocked: number
    terminated: number
  }
  byAccessSituation: {
    withoutAccess: number
    partial: number
    complete: number
    inProcess: number
  }
  byBuilding: Array<{
    buildingId: string
    buildingName: string
    total: number
    active: number
  }>
  byFloor: Array<{
    buildingId: string
    buildingName: string
    floorId: string
    floorName: string
    total: number
  }>
  byUnit: Array<{
    unitId: string
    unitName: string
    total: number
    active: number
  }>
  unitsByBuilding: Array<{
    buildingId: string
    buildingName: string
    units: Array<{ unitId: string; unitName: string; total: number }>
  }>
}

function personnelScope(scope: Scope): SQL {
  return personnelScopeCondition(
    scope,
    sql`p.building_id`,
    sql`p.organizational_unit_id`,
  )
}

async function administrativeStatusCounts(db: Database, where: SQL) {
  const result = await db.execute(sql`
    select p.administrative_status as status, count(*)::int as count
    from public.personnel p
    where ${where}
    group by p.administrative_status
  `)
  const counts = { active: 0, blocked: 0, terminated: 0 }
  for (const row of result.rows as {
    status: keyof typeof counts
    count: number
  }[]) {
    counts[row.status] = row.count
  }
  return counts
}

const ACCESS_SITUATION_SQL = sql`
    required as (
      select pfa.person_id, pfa.media_type_id
      from public.person_floor_access pfa
      join scoped s on s.id = pfa.person_id
      union
      select psa.person_id, psa.media_type_id
      from public.person_special_access psa
      join scoped s on s.id = psa.person_id
    ),
    ready as (
      select distinct ma.person_id, m.media_type_id
      from public.media_assignments ma
      join public.access_media m on m.id = ma.media_id
      join public.media_types mt on mt.id = m.media_type_id
      join scoped s on s.id = ma.person_id
      where ma.ended_at is null
        and m.status = 'delivered'
        and (not mt.requires_programming or ma.programmed_at is not null)
    ),
    coverage as (
      select
        s.id,
        count(r.media_type_id)::int as required_count,
        count(rd.media_type_id)::int as covered_count
      from scoped s
      left join required r on r.person_id = s.id
      left join ready rd
        on rd.person_id = s.id
        and rd.media_type_id = r.media_type_id
      group by s.id
    ),
    pending as (
      select distinct ma.person_id
      from public.media_assignments ma
      join public.access_media m on m.id = ma.media_id
      join required r
        on r.person_id = ma.person_id
        and r.media_type_id = m.media_type_id
      where ma.ended_at is null
        and ma.delivered_at is null
    ),
    active_tickets as (
      select distinct t.target_person_id
      from public.tickets t
      join scoped s on s.id = t.target_person_id
      where t.status in ('open', 'in_progress', 'paused')
    ),
    flags as (
      select
        c.id,
        case
          when c.required_count = 0 or c.covered_count = 0
            then 'without_access'
          when c.covered_count = c.required_count
            then 'complete'
          else 'partial'
        end as situation,
        (p.person_id is not null or t.target_person_id is not null) as in_process
      from coverage c
      left join pending p on p.person_id = c.id
      left join active_tickets t on t.target_person_id = c.id
    )
    select
      count(*) filter (where situation = 'without_access')::int as without_access,
      count(*) filter (where situation = 'partial')::int as partial,
      count(*) filter (where situation = 'complete')::int as complete,
      count(*) filter (where in_process)::int as in_process
    from flags
`

async function accessSituationCounts(db: Database, where: SQL) {
  const result = await db.execute(sql`
    with scoped as (
      select p.id
      from public.personnel p
      where p.administrative_status = 'active' and ${where}
    ),
    ${ACCESS_SITUATION_SQL}
  `)
  const row = result.rows[0] as
    | {
        without_access: number
        partial: number
        complete: number
        in_process: number
      }
    | undefined
  return {
    withoutAccess: row?.without_access ?? 0,
    partial: row?.partial ?? 0,
    complete: row?.complete ?? 0,
    inProcess: row?.in_process ?? 0,
  }
}

async function byBuilding(db: Database, where: SQL) {
  const result = await db.execute(sql`
    select b.id as building_id, b.name as building_name,
      count(*)::int as total,
      count(*) filter (where p.administrative_status = 'active')::int as active
    from public.personnel p
    join public.buildings b on b.id = p.building_id
    where ${where}
    group by b.id, b.name, b.sort_order
    order by b.sort_order nulls last, b.name
  `)
  return (result.rows as Array<Record<string, string | number>>).map((row) => ({
    buildingId: String(row.building_id),
    buildingName: String(row.building_name),
    total: Number(row.total),
    active: Number(row.active),
  }))
}

async function byFloor(db: Database, where: SQL) {
  const result = await db.execute(sql`
    select b.id as building_id, b.name as building_name,
      f.id as floor_id, f.name as floor_name, count(*)::int as total
    from public.personnel p
    join public.buildings b on b.id = p.building_id
    join public.floors f on f.id = p.base_floor_id
    where ${where}
    group by b.id, b.name, b.sort_order, f.id, f.name, f.sort_order
    order by b.sort_order nulls last, b.name, f.sort_order nulls last, f.name
  `)
  return (result.rows as Array<Record<string, string | number>>).map((row) => ({
    buildingId: String(row.building_id),
    buildingName: String(row.building_name),
    floorId: String(row.floor_id),
    floorName: String(row.floor_name),
    total: Number(row.total),
  }))
}

async function byUnit(db: Database, where: SQL) {
  const result = await db.execute(sql`
    select u.id as unit_id, u.name as unit_name,
      count(*)::int as total,
      count(*) filter (where p.administrative_status = 'active')::int as active
    from public.personnel p
    join public.organizational_units u on u.id = p.organizational_unit_id
    where ${where}
    group by u.id, u.name, u.sort_order
    order by u.sort_order nulls last, u.name
  `)
  return (result.rows as Array<Record<string, string | number>>).map((row) => ({
    unitId: String(row.unit_id),
    unitName: String(row.unit_name),
    total: Number(row.total),
    active: Number(row.active),
  }))
}

type UnitBuildingRow = {
  building_id: string
  building_name: string
  unit_id: string
  unit_name: string
  total: number
}

function groupUnitsByBuilding(rows: UnitBuildingRow[]) {
  const buildings: PersonnelDashboardDto['unitsByBuilding'] = []
  for (const row of rows) {
    let building = buildings[buildings.length - 1]
    if (!building || building.buildingId !== row.building_id) {
      building = {
        buildingId: row.building_id,
        buildingName: row.building_name,
        units: [],
      }
      buildings.push(building)
    }
    building.units.push({
      unitId: row.unit_id,
      unitName: row.unit_name,
      total: row.total,
    })
  }
  return buildings
}

async function unitsByBuilding(db: Database, where: SQL) {
  const result = await db.execute(sql`
    select b.id as building_id, b.name as building_name,
      u.id as unit_id, u.name as unit_name, count(*)::int as total
    from public.personnel p
    join public.buildings b on b.id = p.building_id
    join public.organizational_units u on u.id = p.organizational_unit_id
    where ${where}
    group by b.id, b.name, u.id, u.name, b.sort_order, u.sort_order
    order by b.sort_order nulls last, b.name, u.sort_order nulls last, u.name
  `)
  return groupUnitsByBuilding(result.rows as UnitBuildingRow[])
}

export async function getPersonnelDashboard(
  db: Database,
  actor: Actor,
): Promise<PersonnelDashboardDto> {
  const scope = await loadScope(db, actor)
  const where = personnelScope(scope)
  const [status, situation, buildings, floors, units, unitBuildings] =
    await Promise.all([
      administrativeStatusCounts(db, where),
      accessSituationCounts(db, where),
      byBuilding(db, where),
      byFloor(db, where),
      byUnit(db, where),
      unitsByBuilding(db, where),
    ])
  return {
    total: status.active + status.blocked + status.terminated,
    byAdministrativeStatus: status,
    byAccessSituation: situation,
    byBuilding: buildings,
    byFloor: floors,
    byUnit: units,
    unitsByBuilding: unitBuildings,
  }
}

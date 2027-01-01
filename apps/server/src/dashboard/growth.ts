import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, personnelScopeCondition } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { getInstanceSettings } from '../documents/settings.js'
import type { PersonnelGrowthQuery } from './schemas.js'

export type GrowthDelta = {
  initial: number
  final: number
  increment: number
  percent: number | null
}

export type GrowthGroupRow = GrowthDelta & { id: string; name: string }

export type GrowthUnitRow = GrowthGroupRow & { buildings: string[] }

export type GrowthFloorRow = GrowthDelta & {
  buildingId: string
  buildingName: string
  floorId: string
  floorName: string
}

export type PersonnelGrowthDto = {
  startDate: string
  endDate: string
  minCreatedDate: string | null
  totals: GrowthDelta
  byUnit: GrowthUnitRow[]
  byBuilding: GrowthGroupRow[]
  byFloor: GrowthFloorRow[]
}

type CountRow = { initial: number; final: number }
type MappedCountRow = CountRow & { id: string; name: string }
type UnitCountRow = MappedCountRow & { buildings: string[] | null }
type FloorCountRow = CountRow & {
  building_id: string
  building_name: string
  floor_id: string
  floor_name: string
}

type GrowthFilters = {
  where: SQL
  timezone: string
  startDate: string
  endDate: string
}

function growthDelta(initial: number, final: number): GrowthDelta {
  const increment = final - initial
  return {
    initial,
    final,
    increment,
    percent:
      initial === 0 ? null : Math.round((increment * 1000) / initial) / 10,
  }
}

function todayInTimezone(timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const pick = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}

function localCreatedDate(timezone: string): SQL {
  return sql`(p.created_at at time zone ${timezone})::date`
}

function mediaTypeCondition(mediaTypeId: string): SQL {
  return sql`exists (
    select 1
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    where ma.person_id = p.id
      and ma.ended_at is null
      and m.media_type_id = ${mediaTypeId}
  )`
}

async function minCreatedDate(
  db: Database,
  where: SQL,
  timezone: string,
): Promise<string | null> {
  const result = await db.execute(sql`
    select min(${localCreatedDate(timezone)})::text as min_created_date
    from public.personnel p
    where ${where}
  `)
  const row = result.rows[0] as { min_created_date: string | null } | undefined
  return row?.min_created_date ?? null
}

function dateFilters(
  timezone: string,
  startDate: string,
  endDate: string,
): { initial: SQL; final: SQL } {
  const localDate = localCreatedDate(timezone)
  return {
    initial: sql`${localDate} < ${startDate}::date`,
    final: sql`${localDate} <= ${endDate}::date`,
  }
}

async function loadTotals(
  db: Database,
  filters: GrowthFilters,
): Promise<GrowthDelta> {
  const { where, timezone, startDate, endDate } = filters
  const dates = dateFilters(timezone, startDate, endDate)
  const result = await db.execute(sql`
    select
      count(*) filter (where ${dates.initial})::int as initial,
      count(*)::int as final
    from public.personnel p
    where ${where} and ${dates.final}
  `)
  const row = result.rows[0] as CountRow | undefined
  return growthDelta(row?.initial ?? 0, row?.final ?? 0)
}

async function loadUnitRows(
  db: Database,
  filters: GrowthFilters,
): Promise<GrowthUnitRow[]> {
  const { where, timezone, startDate, endDate } = filters
  const dates = dateFilters(timezone, startDate, endDate)
  const result = await db.execute(sql`
    select u.id, u.name,
      count(*) filter (where ${dates.initial})::int as initial,
      count(*)::int as final,
      array_agg(distinct b.name order by b.name) as buildings
    from public.personnel p
    join public.organizational_units u on u.id = p.organizational_unit_id
    join public.buildings b on b.id = p.building_id
    where ${where} and ${dates.final}
    group by u.id, u.name
    order by u.name, u.id
  `)
  return (result.rows as UnitCountRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    ...growthDelta(row.initial, row.final),
    buildings: row.buildings ?? [],
  }))
}

async function loadBuildingRows(
  db: Database,
  filters: GrowthFilters,
): Promise<GrowthGroupRow[]> {
  const { where, timezone, startDate, endDate } = filters
  const dates = dateFilters(timezone, startDate, endDate)
  const result = await db.execute(sql`
    select b.id, b.name,
      count(*) filter (where ${dates.initial})::int as initial,
      count(*)::int as final
    from public.personnel p
    join public.buildings b on b.id = p.building_id
    where ${where} and ${dates.final}
    group by b.id, b.name
    order by b.name, b.id
  `)
  return (result.rows as MappedCountRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    ...growthDelta(row.initial, row.final),
  }))
}

async function loadFloorRows(
  db: Database,
  filters: GrowthFilters,
): Promise<GrowthFloorRow[]> {
  const { where, timezone, startDate, endDate } = filters
  const dates = dateFilters(timezone, startDate, endDate)
  const result = await db.execute(sql`
    select
      b.id as building_id,
      b.name as building_name,
      f.id as floor_id,
      f.name as floor_name,
      count(*) filter (where ${dates.initial})::int as initial,
      count(*)::int as final
    from public.personnel p
    join public.buildings b on b.id = p.building_id
    join public.floors f on f.id = p.base_floor_id
    where ${where} and ${dates.final}
    group by b.id, b.name, f.id, f.name
    order by f.name, b.name, f.id
  `)
  return (result.rows as FloorCountRow[]).map((row) => ({
    buildingId: row.building_id,
    buildingName: row.building_name,
    floorId: row.floor_id,
    floorName: row.floor_name,
    ...growthDelta(row.initial, row.final),
  }))
}

export async function getPersonnelGrowth(
  db: Database,
  actor: Actor,
  query: PersonnelGrowthQuery,
): Promise<PersonnelGrowthDto> {
  const [settings, scope] = await Promise.all([
    getInstanceSettings(db),
    loadScope(db, actor),
  ])
  const conditions: SQL[] = [
    personnelScopeCondition(
      scope,
      sql`p.building_id`,
      sql`p.organizational_unit_id`,
    ),
  ]
  if (query.mediaTypeId) {
    conditions.push(mediaTypeCondition(query.mediaTypeId))
  }
  const where = sql.join(conditions, sql` and `)
  const earliest = await minCreatedDate(db, where, settings.timezone)
  const today = todayInTimezone(settings.timezone)
  const startDate = query.from ?? earliest ?? today
  const endDate = query.to ?? today
  const filters: GrowthFilters = {
    where,
    timezone: settings.timezone,
    startDate,
    endDate,
  }
  const [totals, byUnit, byBuilding, byFloor] = await Promise.all([
    loadTotals(db, filters),
    loadUnitRows(db, filters),
    loadBuildingRows(db, filters),
    loadFloorRows(db, filters),
  ])
  return {
    startDate,
    endDate,
    minCreatedDate: earliest,
    totals,
    byUnit,
    byBuilding,
    byFloor,
  }
}

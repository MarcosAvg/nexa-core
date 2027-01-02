import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, personnelScopeCondition } from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { valueIn } from '../db/filters.js'
import { fuzzySearchCondition } from '../db/search.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import { toIsoTimestamp } from '../http/time.js'
import type {
  ProvisionalAccessStatus,
  ProvisionalEntryListQuery,
} from './schemas.js'

export type ProvisionalEntryDto = {
  id: string
  personId: string | null
  personName: string
  firstName: string
  lastName: string
  employeeNumber: string | null
  organizationalUnitId: string
  organizationalUnitName: string
  buildingId: string
  buildingName: string
  floorId: string | null
  floorName: string | null
  mediaTypeId: string | null
  mediaTypeName: string | null
  reasonId: string
  reasonName: string
  comments: string | null
  statusAtRegistration: ProvisionalAccessStatus
  passId: string | null
  recordedById: string
  recordedByName: string
  recordedAt: string
}

type EntryRow = {
  id: string
  person_id: string | null
  person_name: string
  first_name: string
  last_name: string
  employee_number: string | null
  organizational_unit_id: string
  organizational_unit_name: string
  building_id: string
  building_name: string
  floor_id: string | null
  floor_name: string | null
  media_type_id: string | null
  media_type_name: string | null
  reason_id: string
  reason_name: string
  comments: string | null
  status_at_registration: ProvisionalAccessStatus
  temporary_access_pass_id: string | null
  recorded_by: string
  recorded_by_name: string
  recorded_at: Date | string
}

const ENTRY_SELECT = sql`
  select
    e.id,
    e.person_id,
    btrim(
      coalesce(p.first_name, e.external_first_name) || ' ' ||
      coalesce(p.last_name, e.external_last_name)
    ) as person_name,
    coalesce(p.first_name, e.external_first_name) as first_name,
    coalesce(p.last_name, e.external_last_name) as last_name,
    coalesce(p.employee_number, e.external_employee_number) as employee_number,
    coalesce(p.organizational_unit_id, e.external_organizational_unit_id)
      as organizational_unit_id,
    ou.name as organizational_unit_name,
    e.building_id,
    b.name as building_name,
    e.floor_id,
    f.name as floor_name,
    e.media_type_id,
    mt.name as media_type_name,
    e.reason_id,
    r.name as reason_name,
    e.comments,
    e.status_at_registration,
    e.temporary_access_pass_id,
    e.recorded_by,
    u.full_name as recorded_by_name,
    e.recorded_at
  from public.provisional_access_entries e
  left join public.personnel p on p.id = e.person_id
  join public.organizational_units ou
    on ou.id = coalesce(p.organizational_unit_id, e.external_organizational_unit_id)
  join public.buildings b on b.id = e.building_id
  left join public.floors f on f.id = e.floor_id
  join public.provisional_access_reasons r on r.id = e.reason_id
  left join public.media_types mt on mt.id = e.media_type_id
  join public.users u on u.id = e.recorded_by
`

function toEntryDto(row: EntryRow): ProvisionalEntryDto {
  return {
    id: row.id,
    personId: row.person_id,
    personName: row.person_name,
    firstName: row.first_name,
    lastName: row.last_name,
    employeeNumber: row.employee_number,
    organizationalUnitId: row.organizational_unit_id,
    organizationalUnitName: row.organizational_unit_name,
    buildingId: row.building_id,
    buildingName: row.building_name,
    floorId: row.floor_id,
    floorName: row.floor_name,
    mediaTypeId: row.media_type_id,
    mediaTypeName: row.media_type_name,
    reasonId: row.reason_id,
    reasonName: row.reason_name,
    comments: row.comments,
    statusAtRegistration: row.status_at_registration,
    passId: row.temporary_access_pass_id,
    recordedById: row.recorded_by,
    recordedByName: row.recorded_by_name,
    recordedAt: toIsoTimestamp(row.recorded_at),
  }
}

function dateCondition(
  query: ProvisionalEntryListQuery,
  column: SQL,
  op: '>=' | '<=',
  date: string,
): SQL {
  const timezone = sql`(select timezone from public.instance_settings limit 1)`
  return sql`(${column} at time zone ${timezone})::date ${sql.raw(op)} ${date}::date`
}

function scopeConditions(
  scope: Awaited<ReturnType<typeof loadScope>>,
  query: ProvisionalEntryListQuery,
): SQL[] {
  const conditions: SQL[] = [
    personnelScopeCondition(
      scope,
      sql`e.building_id`,
      sql`coalesce(p.organizational_unit_id, e.external_organizational_unit_id)`,
    ),
  ]
  if (query.from) {
    conditions.push(dateCondition(query, sql`e.recorded_at`, '>=', query.from))
  }
  if (query.to) {
    conditions.push(dateCondition(query, sql`e.recorded_at`, '<=', query.to))
  }
  return conditions
}

function dimensionConditions(query: ProvisionalEntryListQuery): SQL[] {
  const conditions: SQL[] = []
  if (query.buildingId?.length) {
    conditions.push(valueIn(sql`e.building_id`, query.buildingId))
  }
  if (query.reasonId?.length) {
    conditions.push(valueIn(sql`e.reason_id`, query.reasonId))
  }
  if (query.status?.length) {
    conditions.push(valueIn(sql`e.status_at_registration`, query.status))
  }
  if (query.organizationalUnitId?.length) {
    conditions.push(
      valueIn(
        sql`coalesce(p.organizational_unit_id, e.external_organizational_unit_id)`,
        query.organizationalUnitId,
      ),
    )
  }
  if (query.personId) {
    conditions.push(sql`e.person_id = ${query.personId}`)
  }
  return conditions
}

function searchCondition(search: string): SQL | null {
  return fuzzySearchCondition(
    [
      sql`coalesce(p.first_name || ' ' || p.last_name, e.external_first_name || ' ' || e.external_last_name)`,
      sql`coalesce(p.employee_number, e.external_employee_number)`,
    ],
    search,
  )
}

function queryConditions(
  scope: Awaited<ReturnType<typeof loadScope>>,
  query: ProvisionalEntryListQuery,
): SQL[] {
  const conditions = [
    ...scopeConditions(scope, query),
    ...dimensionConditions(query),
  ]
  if (query.search) {
    const search = searchCondition(query.search)
    if (search) conditions.push(search)
  }
  return conditions
}

function whereClause(conditions: SQL[]): SQL {
  return sql`where ${sql.join(conditions, sql` and `)}`
}

export async function loadEntries(
  db: Executor,
  actor: Actor,
  query: ProvisionalEntryListQuery,
): Promise<ProvisionalEntryDto[]> {
  const scope = await loadScope(db, actor)
  const where = whereClause(queryConditions(scope, query))
  const result = await db.execute(sql`
    ${ENTRY_SELECT} ${where}
    order by e.recorded_at desc, e.id
  `)
  return (result.rows as EntryRow[]).map(toEntryDto)
}

export async function listEntries(
  db: Database,
  actor: Actor,
  query: ProvisionalEntryListQuery,
): Promise<PageResult<ProvisionalEntryDto>> {
  const scope = await loadScope(db, actor)
  const conditions = queryConditions(scope, query)
  const where = whereClause(conditions)
  const countResult = await db.execute(sql`
    select count(*)::int as total
    from public.provisional_access_entries e
    left join public.personnel p on p.id = e.person_id
    ${where}
  `)
  const total = (countResult.rows[0] as { total: number }).total
  const result = await db.execute(sql`
    ${ENTRY_SELECT} ${where}
    order by e.recorded_at desc, e.id
    limit ${query.pageSize} offset ${offsetOf(query.page, query.pageSize)}
  `)
  return pageResult((result.rows as EntryRow[]).map(toEntryDto), total, query)
}

export async function getEntryDto(
  db: Executor,
  id: string,
): Promise<ProvisionalEntryDto> {
  const result = await db.execute(
    sql`${ENTRY_SELECT} where e.id = ${id} limit 1`,
  )
  const row = result.rows[0] as EntryRow | undefined
  if (!row) throw new Error(`Provisional entry ${id} not found`)
  return toEntryDto(row)
}

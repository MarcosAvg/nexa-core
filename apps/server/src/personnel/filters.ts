import { sql, type SQL } from 'drizzle-orm'

import type { Scope } from '../authorization/scope.js'
import { personnelScopeCondition } from '../authorization/scope.js'
import { valueIn } from '../db/filters.js'
import { fuzzySearchCondition } from '../db/search.js'
import type { PersonnelListQuery } from './schemas.js'

function personnelSearchCondition(search?: string): SQL | null {
  if (!search) return null
  return fuzzySearchCondition(
    [
      sql`p.first_name || ' ' || p.last_name`,
      sql`p.employee_number`,
      sql`p.email`,
      sql`p.phone`,
    ],
    search,
  )
}

function pushPeopleFilters(conditions: SQL[], query: PersonnelListQuery): void {
  const search = personnelSearchCondition(query.search)
  if (search) conditions.push(search)
  if (query.administrativeStatus?.length) {
    conditions.push(
      valueIn(sql`p.administrative_status`, query.administrativeStatus),
    )
  }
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

function mediaTypeCondition(mediaTypeIds: string[]): SQL {
  return sql`exists (
    select 1 from public.media_assignments fma
    join public.access_media fm on fm.id = fma.media_id
    where fma.person_id = p.id and fma.ended_at is null
      and ${valueIn(sql`fm.media_type_id`, mediaTypeIds)}
  )`
}

export function personnelFilterConditions(
  scope: Scope,
  query: PersonnelListQuery,
): SQL[] {
  const conditions: SQL[] = [
    personnelScopeCondition(
      scope,
      sql`p.building_id`,
      sql`p.organizational_unit_id`,
    ),
  ]
  pushPeopleFilters(conditions, query)
  if (query.mediaTypeId?.length) {
    conditions.push(mediaTypeCondition(query.mediaTypeId))
  }
  return conditions
}

import { sql, type SQL } from 'drizzle-orm'

import { personnelScopeCondition, type Scope } from '../authorization/scope.js'
import type { PersonnelDashboardFilters } from './schemas.js'

const HAS_REQUIRED_SQL = sql`exists (
  select 1 from public.person_floor_access pfa
  where pfa.person_id = p.id
)`

const HAS_READY_SQL = sql`exists (
  select 1 from public.person_floor_access pfa
  join public.media_assignments ma
    on ma.person_id = pfa.person_id and ma.ended_at is null
  join public.access_media m
    on m.id = ma.media_id
    and m.media_type_id = pfa.media_type_id
    and m.status = 'delivered'
  join public.media_types mt on mt.id = m.media_type_id
  where pfa.person_id = p.id
    and (not mt.requires_programming or ma.programmed_at is not null)
)`

const HAS_MISSING_SQL = sql`exists (
  select 1 from public.person_floor_access pfa
  where pfa.person_id = p.id
    and not exists (
      select 1 from public.media_assignments ma
      join public.access_media m
        on m.id = ma.media_id
        and m.media_type_id = pfa.media_type_id
        and m.status = 'delivered'
      join public.media_types mt on mt.id = m.media_type_id
      where ma.person_id = pfa.person_id
        and ma.ended_at is null
        and (not mt.requires_programming or ma.programmed_at is not null)
    )
)`

function situationFilter(
  situation: PersonnelDashboardFilters['accessSituation'],
): SQL | null {
  if (!situation) return null
  if (situation === 'complete') {
    return sql`${HAS_REQUIRED_SQL} and not ${HAS_MISSING_SQL}`
  }
  if (situation === 'partial') {
    return sql`${HAS_REQUIRED_SQL} and ${HAS_READY_SQL} and ${HAS_MISSING_SQL}`
  }
  return sql`not ${HAS_REQUIRED_SQL} or not ${HAS_READY_SQL}`
}

export function personnelWhere(
  scope: Scope,
  filters: PersonnelDashboardFilters,
): SQL {
  const conditions: SQL[] = [
    personnelScopeCondition(
      scope,
      sql`p.building_id`,
      sql`p.organizational_unit_id`,
    ),
  ]
  if (filters.buildingId) {
    conditions.push(sql`p.building_id = ${filters.buildingId}`)
  }
  if (filters.floorId) {
    conditions.push(sql`p.base_floor_id = ${filters.floorId}`)
  }
  if (filters.organizationalUnitId) {
    conditions.push(
      sql`p.organizational_unit_id = ${filters.organizationalUnitId}`,
    )
  }
  if (filters.administrativeStatus) {
    conditions.push(
      sql`p.administrative_status = ${filters.administrativeStatus}`,
    )
  }
  const situation = situationFilter(filters.accessSituation)
  if (situation) conditions.push(situation)
  return sql.join(conditions, sql` and `)
}

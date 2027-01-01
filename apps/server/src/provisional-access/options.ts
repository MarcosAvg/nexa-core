import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  locationScopeCondition,
  personnelScopeCondition,
} from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { fuzzySearchCondition } from '../db/search.js'
import { listProvisionalReasons } from './reasons.js'
import type { ProvisionalPersonLookup } from './schemas.js'

type ProvisionalBuildingOption = {
  id: string
  name: string
  isActive: boolean
  referenceMediaTypeIds: string[]
}

export type ProvisionalOptionsDto = {
  buildings: ProvisionalBuildingOption[]
  mediaTypes: Array<{ id: string; name: string; isActive: boolean }>
  reasons: Array<{ id: string; name: string; sortOrder: number | null }>
}

type BuildingOptionRow = {
  id: string
  name: string
  is_active: boolean
  reference_ids: string[] | null
  media_types: Array<{ id: string; name: string; isActive: boolean }> | null
}

export async function getProvisionalOptions(
  db: Database,
  actor: Actor,
): Promise<ProvisionalOptionsDto> {
  const scope = await loadScope(db, actor)
  const result = await db.execute(sql`
    select b.id, b.name, b.is_active,
      coalesce((
        select array_agg(brmt.media_type_id order by brmt.media_type_id)
        from public.building_reference_media_types brmt
        where brmt.building_id = b.id
      ), '{}') as reference_ids,
      coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', mt.id, 'name', mt.name, 'isActive', mt.is_active
          )
          order by mt.name
        )
        from public.building_reference_media_types brmt
        join public.media_types mt on mt.id = brmt.media_type_id
        where brmt.building_id = b.id
      ), '[]'::jsonb) as media_types
    from public.buildings b
    where ${locationScopeCondition(scope, sql`b.id`)}
    order by b.sort_order nulls last, b.name, b.id
  `)
  const buildings = (result.rows as BuildingOptionRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    isActive: row.is_active,
    referenceMediaTypeIds: row.reference_ids ?? [],
  }))
  const mediaMap = new Map<
    string,
    { id: string; name: string; isActive: boolean }
  >()
  for (const row of result.rows as BuildingOptionRow[]) {
    for (const type of row.media_types ?? []) mediaMap.set(type.id, type)
  }
  const reasons = (await listProvisionalReasons(db))
    .filter((reason) => reason.isActive)
    .map((reason) => ({
      id: reason.id,
      name: reason.name,
      sortOrder: reason.sortOrder,
    }))
  return {
    buildings,
    mediaTypes: [...mediaMap.values()].sort((a, b) =>
      a.name.localeCompare(b.name, 'es'),
    ),
    reasons,
  }
}

export type RegistrationPersonOption = {
  id: string
  fullName: string
  employeeNumber: string | null
  organizationalUnitName: string
}

export async function lookupRegistrationPersons(
  db: Database,
  actor: Actor,
  query: ProvisionalPersonLookup,
): Promise<RegistrationPersonOption[]> {
  const scope = await loadScope(db, actor)
  const conditions = [
    personnelScopeCondition(
      scope,
      sql`p.building_id`,
      sql`p.organizational_unit_id`,
    ),
    sql`p.administrative_status = 'active'`,
  ]
  const search = fuzzySearchCondition(
    [sql`p.first_name || ' ' || p.last_name`, sql`p.employee_number`],
    query.search,
  )
  if (search) conditions.push(search)
  if (query.buildingId)
    conditions.push(sql`p.building_id = ${query.buildingId}`)
  const result = await db.execute(sql`
    select p.id, p.first_name || ' ' || p.last_name as full_name,
      p.employee_number, ou.name as organizational_unit_name
    from public.personnel p
    join public.organizational_units ou on ou.id = p.organizational_unit_id
    where ${sql.join(conditions, sql` and `)}
    order by p.first_name, p.last_name, p.id
    limit ${query.limit}
  `)
  return (
    result.rows as Array<{
      id: string
      full_name: string
      employee_number: string | null
      organizational_unit_name: string
    }>
  ).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    employeeNumber: row.employee_number,
    organizationalUnitName: row.organizational_unit_name,
  }))
}

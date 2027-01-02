import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  locationScopeCondition,
  organizationalScopeCondition,
  personnelScopeCondition,
} from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { fuzzySearchCondition } from '../db/search.js'
import { listProvisionalReasons } from './reasons.js'
import type { ProvisionalPersonLookup } from './schemas.js'

type FloorOption = { id: string; name: string; isActive: boolean }

type ProvisionalBuildingOption = {
  id: string
  name: string
  isActive: boolean
  referenceMediaTypeIds: string[]
  floors: FloorOption[]
}

export type ProvisionalOptionsDto = {
  buildings: ProvisionalBuildingOption[]
  mediaTypes: Array<{ id: string; name: string; isActive: boolean }>
  reasons: Array<{ id: string; name: string; sortOrder: number | null }>
  organizationalUnits: Array<{ id: string; name: string }>
}

type BuildingOptionRow = {
  id: string
  name: string
  is_active: boolean
  reference_ids: string[] | null
  media_types: Array<{ id: string; name: string; isActive: boolean }> | null
  floors: FloorOption[] | null
}

type MediaTypeOption = { id: string; name: string; isActive: boolean }

function buildingRowsToOptions(rows: BuildingOptionRow[]): {
  buildings: ProvisionalBuildingOption[]
  mediaTypes: MediaTypeOption[]
} {
  const mediaMap = new Map<string, MediaTypeOption>()
  const buildings = rows.map((row) => {
    for (const type of row.media_types ?? []) mediaMap.set(type.id, type)
    return {
      id: row.id,
      name: row.name,
      isActive: row.is_active,
      referenceMediaTypeIds: row.reference_ids ?? [],
      floors: row.floors ?? [],
    }
  })
  const mediaTypes = [...mediaMap.values()].sort((a, b) =>
    a.name.localeCompare(b.name, 'es'),
  )
  return { buildings, mediaTypes }
}

async function loadOrganizationalUnits(
  db: Database,
  scope: Awaited<ReturnType<typeof loadScope>>,
): Promise<Array<{ id: string; name: string }>> {
  const orgCondition =
    scope.organizationalUnitIds.size > 0
      ? organizationalScopeCondition(scope, sql`id`)
      : sql`true`
  const units = await db.execute(sql`
    select id, name
    from public.organizational_units
    where is_active and ${orgCondition}
    order by sort_order nulls last, name, id
  `)
  return (units.rows as Array<{ id: string; name: string }>).map((row) => ({
    id: row.id,
    name: row.name,
  }))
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
      ), '[]'::jsonb) as media_types,
      coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', f.id, 'name', f.name, 'isActive', f.is_active
          )
          order by f.sort_order nulls last, f.name, f.id
        )
        from public.floors f
        where f.building_id = b.id
      ), '[]'::jsonb) as floors
    from public.buildings b
    where ${locationScopeCondition(scope, sql`b.id`)}
    order by b.sort_order nulls last, b.name, b.id
  `)
  const { buildings, mediaTypes } = buildingRowsToOptions(
    result.rows as BuildingOptionRow[],
  )
  const reasons = (await listProvisionalReasons(db))
    .filter((reason) => reason.isActive)
    .map((reason) => ({
      id: reason.id,
      name: reason.name,
      sortOrder: reason.sortOrder,
    }))
  const organizationalUnits = await loadOrganizationalUnits(db, scope)
  return { buildings, mediaTypes, reasons, organizationalUnits }
}

export type RegistrationPersonOption = {
  id: string
  fullName: string
  firstName: string
  lastName: string
  employeeNumber: string | null
  organizationalUnitId: string
  organizationalUnitName: string
  buildingId: string
  baseFloorId: string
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
      p.first_name, p.last_name, p.employee_number,
      p.organizational_unit_id, ou.name as organizational_unit_name,
      p.building_id, p.base_floor_id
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
      first_name: string
      last_name: string
      employee_number: string | null
      organizational_unit_id: string
      organizational_unit_name: string
      building_id: string
      base_floor_id: string
    }>
  ).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    firstName: row.first_name,
    lastName: row.last_name,
    employeeNumber: row.employee_number,
    organizationalUnitId: row.organizational_unit_id,
    organizationalUnitName: row.organizational_unit_name,
    buildingId: row.building_id,
    baseFloorId: row.base_floor_id,
  }))
}

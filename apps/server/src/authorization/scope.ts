import { sql, type SQL } from 'drizzle-orm'

import type { Executor } from '../db/client.js'

export type Scope = {
  hasGlobalScope: boolean
  locationNodeIds: Set<string>
  organizationalUnitIds: Set<string>
}

type IdRow = { id: string }
type FlagRow = { has_global_scope: boolean }

function globalScope(): Scope {
  return {
    hasGlobalScope: true,
    locationNodeIds: new Set(),
    organizationalUnitIds: new Set(),
  }
}

async function locationIdsForUser(
  db: Executor,
  userId: string,
): Promise<Set<string>> {
  const result = await db.execute(sql`
    select building_id as id
    from public.user_scope_assignments
    where user_id = ${userId} and building_id is not null
  `)
  return new Set((result.rows as IdRow[]).map((row) => row.id))
}

async function orgUnitIdsForUser(
  db: Executor,
  userId: string,
): Promise<Set<string>> {
  const result = await db.execute(sql`
    with recursive tree as (
      select u.id
      from public.organizational_units u
      join public.user_scope_assignments usa
        on usa.organizational_unit_id = u.id and usa.user_id = ${userId}
      union
      select child.id
      from public.organizational_units child
      join tree t on child.parent_id = t.id
    )
    select id from tree
  `)
  return new Set((result.rows as IdRow[]).map((row) => row.id))
}

export async function loadScopeForUserId(
  db: Executor,
  userId: string,
): Promise<Scope> {
  const flag = await db.execute(sql`
    select has_global_scope from public.users where id = ${userId}
  `)
  const row = flag.rows[0] as FlagRow | undefined
  if (row?.has_global_scope) return globalScope()
  return {
    hasGlobalScope: false,
    locationNodeIds: await locationIdsForUser(db, userId),
    organizationalUnitIds: await orgUnitIdsForUser(db, userId),
  }
}

export async function loadScope(
  db: Executor,
  actor: { id: string; hasGlobalScope: boolean },
): Promise<Scope> {
  if (actor.hasGlobalScope) return globalScope()
  return {
    hasGlobalScope: false,
    locationNodeIds: await locationIdsForUser(db, actor.id),
    organizationalUnitIds: await orgUnitIdsForUser(db, actor.id),
  }
}

function idList(ids: Set<string>): SQL {
  return sql.join(
    [...ids].map((id) => sql`${id}`),
    sql`, `,
  )
}

export function locationScopeCondition(scope: Scope, column: SQL): SQL {
  if (scope.hasGlobalScope) return sql`true`
  if (scope.locationNodeIds.size === 0) return sql`false`
  return sql`${column} in (${idList(scope.locationNodeIds)})`
}

export function organizationalScopeCondition(scope: Scope, column: SQL): SQL {
  if (scope.hasGlobalScope) return sql`true`
  if (scope.organizationalUnitIds.size === 0) return sql`false`
  return sql`${column} in (${idList(scope.organizationalUnitIds)})`
}

export function matchesLocation(
  scope: Scope,
  nodeIds: Array<string | null | undefined>,
): boolean {
  if (scope.hasGlobalScope) return true
  return nodeIds.some((id) => id != null && scope.locationNodeIds.has(id))
}

export function matchesOrganizationalUnit(
  scope: Scope,
  unitId: string | null | undefined,
): boolean {
  if (scope.hasGlobalScope) return true
  return unitId != null && scope.organizationalUnitIds.has(unitId)
}

export function personnelScopeCondition(
  scope: Scope,
  buildingColumn: SQL,
  organizationalUnitColumn: SQL,
): SQL {
  if (scope.hasGlobalScope) return sql`true`
  const parts: SQL[] = []
  if (scope.locationNodeIds.size > 0) {
    parts.push(locationScopeCondition(scope, buildingColumn))
  }
  if (scope.organizationalUnitIds.size > 0) {
    parts.push(organizationalScopeCondition(scope, organizationalUnitColumn))
  }
  if (parts.length === 0) return sql`false`
  return sql`(${sql.join(parts, sql` and `)})`
}

export type PersonnelScopeTarget = {
  buildingId: string
  baseFloorId: string
  organizationalUnitId: string
}

export function personnelInScope(
  scope: Scope,
  target: PersonnelScopeTarget,
): boolean {
  if (scope.hasGlobalScope) return true
  const hasLocation = scope.locationNodeIds.size > 0
  const hasOrg = scope.organizationalUnitIds.size > 0
  if (!hasLocation && !hasOrg) return false
  if (hasLocation && !matchesLocation(scope, [target.buildingId])) {
    return false
  }
  if (
    hasOrg &&
    !matchesOrganizationalUnit(scope, target.organizationalUnitId)
  ) {
    return false
  }
  return true
}

export type MediaAssigneeScope = {
  buildingId: string
  organizationalUnitId: string
}

function assignedPersonMatchesScope(
  scope: Scope,
  assignedPerson?: MediaAssigneeScope | null,
): boolean {
  if (scope.organizationalUnitIds.size === 0) return true
  if (!assignedPerson) return false
  if (!matchesOrganizationalUnit(scope, assignedPerson.organizationalUnitId)) {
    return false
  }
  if (scope.locationNodeIds.size > 0) {
    return matchesLocation(scope, [assignedPerson.buildingId])
  }
  return true
}

export function mediaInScope(
  scope: Scope,
  accessNodeIds: string[],
  assignedPerson?: MediaAssigneeScope | null,
): boolean {
  if (scope.hasGlobalScope) return true
  const hasLocation = scope.locationNodeIds.size > 0
  const hasOrg = scope.organizationalUnitIds.size > 0
  if (!hasLocation && !hasOrg) return false
  if (hasLocation && !matchesLocation(scope, accessNodeIds)) return false
  return assignedPersonMatchesScope(scope, assignedPerson)
}

export function mediaTypeInScope(
  scope: Scope,
  typeBuildingIds: string[],
): boolean {
  if (scope.hasGlobalScope) return true
  const hasLocation = scope.locationNodeIds.size > 0
  const hasOrg = scope.organizationalUnitIds.size > 0
  if (!hasLocation && !hasOrg) return false
  if (hasLocation) return matchesLocation(scope, typeBuildingIds)
  return true
}

export function mediaTypeScopeCondition(scope: Scope, mediaTypeId: SQL): SQL {
  if (scope.hasGlobalScope) return sql`true`
  const hasLocation = scope.locationNodeIds.size > 0
  const hasOrg = scope.organizationalUnitIds.size > 0
  if (!hasLocation && !hasOrg) return sql`false`
  if (!hasLocation) return sql`true`
  return sql`exists (
    select 1 from public.media_type_buildings mtb
    where mtb.media_type_id = ${mediaTypeId}
      and ${locationScopeCondition(scope, sql`mtb.building_id`)}
  )`
}

export function mediaScopeCondition(scope: Scope, mediaId: SQL): SQL {
  if (scope.hasGlobalScope) return sql`true`
  const hasLocation = scope.locationNodeIds.size > 0
  const hasOrg = scope.organizationalUnitIds.size > 0
  if (!hasLocation && !hasOrg) return sql`false`
  const parts: SQL[] = []
  if (hasLocation) {
    parts.push(sql`exists (
      select 1 from public.access_media msc
      join public.media_type_buildings mtb
        on mtb.media_type_id = msc.media_type_id
      where msc.id = ${mediaId}
        and ${locationScopeCondition(scope, sql`mtb.building_id`)}
    )`)
  }
  if (hasOrg) {
    parts.push(sql`exists (
      select 1 from public.media_assignments ma
      join public.personnel p on p.id = ma.person_id
      join public.access_media msc on msc.id = ma.media_id
      where msc.id = ${mediaId}
        and ma.ended_at is null
        and ${personnelScopeCondition(
          scope,
          sql`p.building_id`,
          sql`p.organizational_unit_id`,
        )}
    )`)
  }
  return sql`(${sql.join(parts, sql` and `)})`
}

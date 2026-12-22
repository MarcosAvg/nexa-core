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
    with recursive tree as (
      select n.id
      from public.location_nodes n
      join public.user_scope_assignments usa
        on usa.location_node_id = n.id and usa.user_id = ${userId}
      union
      select child.id
      from public.location_nodes child
      join tree t on child.parent_id = t.id
    )
    select id from tree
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

export type PersonnelScopeTarget = {
  buildingNodeId: string
  baseFloorNodeId: string
  organizationalUnitId: string
}

export function personnelInScope(
  scope: Scope,
  target: PersonnelScopeTarget,
): boolean {
  if (scope.hasGlobalScope) return true
  return (
    matchesLocation(scope, [target.buildingNodeId, target.baseFloorNodeId]) ||
    matchesOrganizationalUnit(scope, target.organizationalUnitId)
  )
}

export function mediaInScope(
  scope: Scope,
  permissionNodeIds: string[],
): boolean {
  if (scope.hasGlobalScope) return true
  return matchesLocation(scope, permissionNodeIds)
}

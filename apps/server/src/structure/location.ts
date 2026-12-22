import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  locationScopeCondition,
  matchesLocation,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isTriggerException } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import type {
  LocationNodeCreateInput,
  LocationNodeUpdateInput,
} from './schemas.js'

export type LocationNodeDto = {
  id: string
  parentId: string | null
  nodeTypeId: string
  semanticKind: string
  name: string
  hasAccessControl: boolean
  isActive: boolean
}

type NodeRow = {
  id: string
  parent_id: string | null
  node_type_id: string
  semantic_kind: string
  name: string
  has_access_control: boolean
  is_active: boolean
}

const NODE_SELECT = sql`
  select n.id, n.parent_id, n.node_type_id, t.semantic_kind, n.name,
    n.has_access_control, n.is_active
  from public.location_nodes n
  join public.location_node_types t on t.id = n.node_type_id
`

function toNodeDto(row: NodeRow): LocationNodeDto {
  return {
    id: row.id,
    parentId: row.parent_id,
    nodeTypeId: row.node_type_id,
    semanticKind: row.semantic_kind,
    name: row.name,
    hasAccessControl: row.has_access_control,
    isActive: row.is_active,
  }
}

function hierarchyError(error: unknown): never {
  if (error instanceof AppError) throw error
  if (isTriggerException(error) || isForeignKeyViolation(error)) {
    throw new AppError(422, 'invalid_hierarchy', 'La jerarquía no es válida')
  }
  throw error
}

export async function listLocationNodes(
  db: Database,
  actor: Actor,
): Promise<LocationNodeDto[]> {
  const scope = await loadScope(db, actor)
  const where = locationScopeCondition(scope, sql`n.id`)
  const result = await db.execute(sql`
    ${NODE_SELECT}
    where ${where}
    order by n.name, n.id
  `)
  return (result.rows as NodeRow[]).map(toNodeDto)
}

async function loadNode(db: Executor, id: string): Promise<NodeRow> {
  const result = await db.execute(
    sql`${NODE_SELECT} where n.id = ${id} limit 1`,
  )
  const row = result.rows[0] as NodeRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Nodo no encontrado')
  return row
}

async function loadTypeKind(db: Executor, nodeTypeId: string): Promise<string> {
  const result = await db.execute(sql`
    select semantic_kind from public.location_node_types where id = ${nodeTypeId}
  `)
  const row = result.rows[0] as { semantic_kind: string } | undefined
  if (!row) throw new AppError(422, 'invalid_type', 'El tipo de nodo no existe')
  return row.semantic_kind
}

async function validateNodeShape(
  db: Executor,
  nodeTypeId: string,
  parentId: string | null,
): Promise<void> {
  const kind = await loadTypeKind(db, nodeTypeId)
  if (kind === 'building' && parentId !== null) {
    throw new AppError(422, 'invalid_hierarchy', 'Un edificio no tiene padre')
  }
  if (kind !== 'building' && parentId === null) {
    throw new AppError(
      422,
      'invalid_hierarchy',
      'Solo un edificio puede ser raíz',
    )
  }
  if (parentId) await loadNode(db, parentId)
}

export async function createLocationNode(
  db: Database,
  actor: Actor,
  input: LocationNodeCreateInput,
): Promise<LocationNodeDto> {
  const scope = await loadScope(db, actor)
  const parentId = input.parentId ?? null
  try {
    return await db.transaction(async (tx) => {
      await validateNodeShape(tx, input.nodeTypeId, parentId)
      const canCreate =
        (parentId === null && scope.hasGlobalScope) ||
        (parentId !== null && matchesLocation(scope, [parentId]))
      if (!canCreate) {
        throw new AppError(403, 'forbidden', 'El nodo está fuera de tu alcance')
      }
      const result = await tx.execute(sql`
        insert into public.location_nodes (
          parent_id, node_type_id, name, has_access_control
        ) values (
          ${parentId}, ${input.nodeTypeId}, ${input.name}, ${input.hasAccessControl}
        )
        returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'location_node',
        entityId: id,
        action: 'created',
        data: input,
      })
      return toNodeDto(await loadNode(tx, id))
    })
  } catch (error) {
    hierarchyError(error)
  }
}

export async function updateLocationNode(
  db: Database,
  actor: Actor,
  id: string,
  input: LocationNodeUpdateInput,
): Promise<LocationNodeDto> {
  const scope = await loadScope(db, actor)
  if (!matchesLocation(scope, [id])) {
    throw new AppError(404, 'not_found', 'Nodo no encontrado')
  }
  try {
    return await db.transaction(async (tx) => {
      const current = await loadNode(tx, id)
      const nodeTypeId = input.nodeTypeId ?? current.node_type_id
      const parentId =
        input.parentId === undefined ? current.parent_id : input.parentId
      await validateNodeShape(tx, nodeTypeId, parentId)
      if (parentId && !matchesLocation(scope, [parentId])) {
        throw new AppError(
          403,
          'forbidden',
          'El nodo padre está fuera de tu alcance',
        )
      }
      await tx.execute(sql`
        update public.location_nodes
        set
          node_type_id = ${nodeTypeId},
          parent_id = ${parentId},
          name = ${input.name ?? current.name},
          has_access_control = ${input.hasAccessControl ?? current.has_access_control},
          is_active = ${input.isActive ?? current.is_active}
        where id = ${id}
      `)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'location_node',
        entityId: id,
        action: 'updated',
        data: input,
      })
      return toNodeDto(await loadNode(tx, id))
    })
  } catch (error) {
    hierarchyError(error)
  }
}

export async function deleteLocationNode(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  const scope = await loadScope(db, actor)
  if (!matchesLocation(scope, [id])) {
    throw new AppError(404, 'not_found', 'Nodo no encontrado')
  }
  try {
    await db.transaction(async (tx) => {
      const result = await tx.execute(
        sql`delete from public.location_nodes where id = ${id} returning id`,
      )
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Nodo no encontrado')
      }
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'location_node',
        entityId: id,
        action: 'deleted',
      })
    })
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError(
        409,
        'in_use',
        'El nodo tiene referencias y está en uso',
      )
    }
    throw error
  }
}

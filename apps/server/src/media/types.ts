import { sql } from 'drizzle-orm'

import { validateAccessNodes } from '../access/nodes.js'
import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import { loadScope, type Scope } from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import type { MediaTypeCreateInput, MediaTypeUpdateInput } from './schemas.js'

export type MediaTypeDto = {
  id: string
  name: string
  description: string | null
  isActive: boolean
  accessNodeIds: string[]
}

type TypeRow = {
  id: string
  name: string
  description: string | null
  is_active: boolean
  access_nodes: string[] | null
}

const SELECT = sql`
  select mt.id, mt.name, mt.description, mt.is_active,
    coalesce((
      select array_agg(a.location_node_id order by a.location_node_id)
      from public.media_type_access_nodes a
      where a.media_type_id = mt.id
    ), '{}') as access_nodes
  from public.media_types mt
`

function toDto(row: TypeRow): MediaTypeDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isActive: row.is_active,
    accessNodeIds: row.access_nodes ?? [],
  }
}

async function getMediaType(db: Executor, id: string): Promise<MediaTypeDto> {
  const result = await db.execute(sql`${SELECT} where mt.id = ${id} limit 1`)
  const row = result.rows[0] as TypeRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Tipo de medio no encontrado')
  return toDto(row)
}

export async function listMediaTypes(db: Database): Promise<MediaTypeDto[]> {
  const result = await db.execute(sql`${SELECT} order by mt.name`)
  return (result.rows as TypeRow[]).map(toDto)
}

async function writeTypeAccess(
  tx: Executor,
  typeId: string,
  nodes: string[],
): Promise<void> {
  await tx.execute(
    sql`delete from public.media_type_access_nodes where media_type_id = ${typeId}`,
  )
  await tx.execute(sql`
    insert into public.media_type_access_nodes (media_type_id, location_node_id)
    select ${typeId}, jsonb_array_elements_text(${JSON.stringify(nodes)}::jsonb)::uuid
  `)
}

type TypeAccessInput = {
  tx: Executor
  scope: Scope
  actor: Actor
  typeId: string
  nodeIds: string[]
}

async function updateTypeAccess(input: TypeAccessInput): Promise<string[]> {
  const { tx, scope, actor, typeId, nodeIds } = input
  const nodes = await validateAccessNodes(tx, scope, nodeIds)
  const current = await getMediaType(tx, typeId)
  const existing = [...current.accessNodeIds].sort()
  const unchanged =
    nodes.length === existing.length &&
    nodes.every((id, index) => id === existing[index])
  if (unchanged) return []
  await writeTypeAccess(tx, typeId, nodes)
  await recordAudit(tx, {
    actorId: actor.id,
    entityType: 'media_type',
    entityId: typeId,
    action: 'access_updated',
    data: { accessNodeIds: nodes },
  })
  return nodes
}

export async function createMediaType(
  db: Database,
  actor: Actor,
  input: MediaTypeCreateInput,
): Promise<MediaTypeDto> {
  try {
    return await db.transaction(async (tx) => {
      const scope = await loadScope(tx, actor)
      const nodes = await validateAccessNodes(tx, scope, input.accessNodeIds)
      const result = await tx.execute(sql`
        insert into public.media_types (name, description)
        values (${input.name}, ${input.description ?? null}) returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      if (nodes.length > 0) await writeTypeAccess(tx, id, nodes)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'media_type',
        entityId: id,
        action: 'created',
        data: { ...input, accessNodeIds: nodes },
      })
      return getMediaType(tx, id)
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'name_taken', 'Ya existe un tipo con ese nombre')
    }
    throw error
  }
}

export async function updateMediaType(
  db: Database,
  actor: Actor,
  id: string,
  input: MediaTypeUpdateInput,
): Promise<MediaTypeDto> {
  const name = input.name === undefined ? sql`name` : sql`${input.name}`
  const description =
    input.description === undefined
      ? sql`description`
      : input.description === null
        ? sql`null`
        : sql`${input.description}`
  const isActive =
    input.isActive === undefined ? sql`is_active` : sql`${input.isActive}`
  try {
    return await db.transaction(async (tx) => {
      const scope = await loadScope(tx, actor)
      const result = await tx.execute(sql`
        update public.media_types
        set name = ${name}, description = ${description}, is_active = ${isActive}
        where id = ${id} returning id
      `)
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Tipo de medio no encontrado')
      }
      const nodes = input.accessNodeIds
        ? await updateTypeAccess({
            tx,
            scope,
            actor,
            typeId: id,
            nodeIds: input.accessNodeIds,
          })
        : null
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'media_type',
        entityId: id,
        action: 'updated',
        data: { ...input, ...(nodes?.length ? { accessNodeIds: nodes } : {}) },
      })
      return getMediaType(tx, id)
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'name_taken', 'Ya existe un tipo con ese nombre')
    }
    throw error
  }
}

export async function deleteMediaType(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const result = await tx.execute(
        sql`delete from public.media_types where id = ${id} returning id`,
      )
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Tipo de medio no encontrado')
      }
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'media_type',
        entityId: id,
        action: 'deleted',
      })
    })
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError(409, 'in_use', 'El tipo está en uso')
    }
    throw error
  }
}

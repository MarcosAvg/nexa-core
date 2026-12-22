import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import type {
  LocationTypeCreateInput,
  LocationTypeUpdateInput,
} from './schemas.js'

export type LocationTypeDto = {
  id: string
  semanticKind: string
  name: string
  description: string | null
  isActive: boolean
}

type TypeRow = {
  id: string
  semantic_kind: string
  name: string
  description: string | null
  is_active: boolean
}

const TYPE_SELECT = sql`
  select id, semantic_kind, name, description, is_active
  from public.location_node_types
`

function toTypeDto(row: TypeRow): LocationTypeDto {
  return {
    id: row.id,
    semanticKind: row.semantic_kind,
    name: row.name,
    description: row.description,
    isActive: row.is_active,
  }
}

export async function listLocationTypes(
  db: Database,
): Promise<LocationTypeDto[]> {
  const result = await db.execute(sql`
    ${TYPE_SELECT} order by semantic_kind, name
  `)
  return (result.rows as TypeRow[]).map(toTypeDto)
}

async function getLocationType(
  db: Executor,
  id: string,
): Promise<LocationTypeDto> {
  const result = await db.execute(sql`${TYPE_SELECT} where id = ${id} limit 1`)
  const row = result.rows[0] as TypeRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Tipo no encontrado')
  return toTypeDto(row)
}

export async function createLocationType(
  db: Database,
  actor: Actor,
  input: LocationTypeCreateInput,
): Promise<LocationTypeDto> {
  try {
    return await db.transaction(async (tx) => {
      const result = await tx.execute(sql`
        insert into public.location_node_types (
          semantic_kind, name, description
        ) values (${input.semanticKind}, ${input.name}, ${input.description ?? null})
        returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'location_node_type',
        entityId: id,
        action: 'created',
        data: input,
      })
      return getLocationType(tx, id)
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'name_taken', 'Ya existe un tipo con ese nombre')
    }
    throw error
  }
}

export async function updateLocationType(
  db: Database,
  actor: Actor,
  id: string,
  input: LocationTypeUpdateInput,
): Promise<LocationTypeDto> {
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
      const result = await tx.execute(sql`
        update public.location_node_types
        set name = ${name}, description = ${description}, is_active = ${isActive}
        where id = ${id}
        returning id
      `)
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Tipo no encontrado')
      }
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'location_node_type',
        entityId: id,
        action: 'updated',
        data: input,
      })
      return getLocationType(tx, id)
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'name_taken', 'Ya existe un tipo con ese nombre')
    }
    throw error
  }
}

export async function deleteLocationType(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const result = await tx.execute(
        sql`delete from public.location_node_types where id = ${id} returning id`,
      )
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Tipo no encontrado')
      }
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'location_node_type',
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

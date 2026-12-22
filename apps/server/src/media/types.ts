import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import type { MediaTypeCreateInput, MediaTypeUpdateInput } from './schemas.js'

export type MediaTypeDto = {
  id: string
  name: string
  description: string | null
  isActive: boolean
}

type TypeRow = {
  id: string
  name: string
  description: string | null
  is_active: boolean
}

const SELECT = sql`
  select id, name, description, is_active from public.media_types
`

function toDto(row: TypeRow): MediaTypeDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isActive: row.is_active,
  }
}

async function getMediaType(db: Executor, id: string): Promise<MediaTypeDto> {
  const result = await db.execute(sql`${SELECT} where id = ${id} limit 1`)
  const row = result.rows[0] as TypeRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Tipo de medio no encontrado')
  return toDto(row)
}

export async function listMediaTypes(db: Database): Promise<MediaTypeDto[]> {
  const result = await db.execute(sql`${SELECT} order by name`)
  return (result.rows as TypeRow[]).map(toDto)
}

export async function createMediaType(
  db: Database,
  actor: Actor,
  input: MediaTypeCreateInput,
): Promise<MediaTypeDto> {
  try {
    return await db.transaction(async (tx) => {
      const result = await tx.execute(sql`
        insert into public.media_types (name, description)
        values (${input.name}, ${input.description ?? null}) returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'media_type',
        entityId: id,
        action: 'created',
        data: input,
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
      const result = await tx.execute(sql`
        update public.media_types
        set name = ${name}, description = ${description}, is_active = ${isActive}
        where id = ${id} returning id
      `)
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Tipo de medio no encontrado')
      }
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'media_type',
        entityId: id,
        action: 'updated',
        data: input,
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

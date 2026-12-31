import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaTypeInScope,
  mediaTypeScopeCondition,
  type Scope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { reorderGroup, type ReorderInput } from '../ordering.js'
import type { MediaTypeCreateInput, MediaTypeUpdateInput } from './schemas.js'
import {
  buildingsInScope,
  validateBuildings,
  writeBuildings,
} from './type-buildings.js'
import {
  destinationIdsForBuildings,
  resolveUpdateDestinations,
  validateDestinations,
  writeDestinations,
} from './type-destinations.js'

export type MediaTypeDto = {
  id: string
  name: string
  description: string | null
  color: string
  sortOrder: number | null
  isActive: boolean
  buildingIds: string[]
  floorIds: string[]
  specialAccessIds: string[]
  requiresProgramming: boolean
  requiresResponsiva: boolean
  requiresIdentifier: boolean
}

type TypeRow = {
  id: string
  name: string
  description: string | null
  color: string
  sort_order: number | null
  is_active: boolean
  buildings: string[] | null
  floors: string[] | null
  special_accesses: string[] | null
  requires_programming: boolean
  requires_responsiva: boolean
  requires_identifier: boolean
}

const SELECT = sql`
  select mt.id, mt.name, mt.description, mt.color, mt.sort_order, mt.is_active,
    coalesce((
      select array_agg(building_id order by building_id)
      from public.media_type_buildings where media_type_id = mt.id
    ), '{}') as buildings,
    coalesce((
      select array_agg(floor_id order by floor_id)
      from public.media_type_floors where media_type_id = mt.id
    ), '{}') as floors,
    coalesce((
      select array_agg(special_access_id order by special_access_id)
      from public.media_type_special_accesses where media_type_id = mt.id
    ), '{}') as special_accesses,
    mt.requires_programming, mt.requires_responsiva,
    mt.requires_identifier
  from public.media_types mt
`

function toDto(row: TypeRow): MediaTypeDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    color: row.color,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    buildingIds: row.buildings ?? [],
    floorIds: row.floors ?? [],
    specialAccessIds: row.special_accesses ?? [],
    requiresProgramming: row.requires_programming,
    requiresResponsiva: row.requires_responsiva,
    requiresIdentifier: row.requires_identifier,
  }
}

async function getMediaType(db: Executor, id: string): Promise<MediaTypeDto> {
  const result = await db.execute(sql`${SELECT} where mt.id = ${id} limit 1`)
  const row = result.rows[0] as TypeRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Tipo de medio no encontrado')
  return toDto(row)
}

export async function listMediaTypes(
  db: Database,
  actor: Actor,
): Promise<MediaTypeDto[]> {
  const scope = await loadScope(db, actor)
  const result = await db.execute(sql`
    ${SELECT}
    where ${mediaTypeScopeCondition(scope, sql`mt.id`)}
    order by mt.sort_order nulls last, mt.name, mt.id
  `)
  return (result.rows as TypeRow[]).map(toDto)
}

function assertTypeInScope(scope: Scope, current: MediaTypeDto): void {
  if (
    !mediaTypeInScope(scope, current.buildingIds) ||
    !buildingsInScope(scope, current.buildingIds)
  ) {
    throw new AppError(404, 'not_found', 'Tipo de medio fuera de alcance')
  }
}

export async function createMediaType(
  db: Database,
  actor: Actor,
  input: MediaTypeCreateInput,
): Promise<MediaTypeDto> {
  try {
    return await db.transaction(async (tx) => {
      const buildings = await validateBuildings(tx, actor, input.buildingIds)
      const defaults =
        input.floorIds === undefined || input.specialAccessIds === undefined
          ? await destinationIdsForBuildings(tx, buildings)
          : { floorIds: [], specialAccessIds: [] }
      const floorIds = await validateDestinations({
        db: tx,
        table: 'floors',
        buildingIds: buildings,
        ids: input.floorIds ?? defaults.floorIds,
        missingMessage: 'El piso indicado no existe',
      })
      const specialAccessIds = await validateDestinations({
        db: tx,
        table: 'special_accesses',
        buildingIds: buildings,
        ids: input.specialAccessIds ?? defaults.specialAccessIds,
        missingMessage: 'El acceso especial no existe',
      })
      const result = await tx.execute(sql`
        insert into public.media_types (
          name, description, color, requires_programming,
          requires_responsiva, requires_identifier
        ) values (
          ${input.name}, ${input.description ?? null}, ${input.color},
          ${input.requiresProgramming}, ${input.requiresResponsiva},
          ${input.requiresIdentifier}
        ) returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await writeBuildings(tx, id, buildings)
      await writeDestinations(tx, {
        typeId: id,
        floorIds,
        specialAccessIds,
      })
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'media_type',
        entityId: id,
        action: 'created',
        data: { ...input, buildingIds: buildings, floorIds, specialAccessIds },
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

function mergedType(current: MediaTypeDto, input: MediaTypeUpdateInput) {
  return {
    name: input.name ?? current.name,
    description:
      input.description === undefined ? current.description : input.description,
    color: input.color ?? current.color,
    isActive: input.isActive ?? current.isActive,
    requiresProgramming:
      input.requiresProgramming ?? current.requiresProgramming,
    requiresResponsiva: input.requiresResponsiva ?? current.requiresResponsiva,
    requiresIdentifier: input.requiresIdentifier ?? current.requiresIdentifier,
  }
}

export async function updateMediaType(
  db: Database,
  actor: Actor,
  id: string,
  input: MediaTypeUpdateInput,
): Promise<MediaTypeDto> {
  try {
    return await db.transaction(async (tx) => {
      const scope = await loadScope(tx, actor)
      const current = await getMediaType(tx, id)
      assertTypeInScope(scope, current)
      const { buildings, buildingsChanged, floorIds, specialAccessIds } =
        await resolveUpdateDestinations({
          tx,
          actor,
          current,
          input,
        })
      const values = mergedType(current, input)
      await tx.execute(sql`
        update public.media_types set
          name = ${values.name},
          description = ${values.description},
          color = ${values.color},
          is_active = ${values.isActive},
          requires_programming = ${values.requiresProgramming},
          requires_responsiva = ${values.requiresResponsiva},
          requires_identifier = ${values.requiresIdentifier}
        where id = ${id}
      `)
      if (buildingsChanged) await writeBuildings(tx, id, buildings)
      await writeDestinations(tx, {
        typeId: id,
        floorIds,
        specialAccessIds,
      })
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'media_type',
        entityId: id,
        action: 'updated',
        data: {
          ...input,
          ...(buildingsChanged ? { buildingIds: buildings } : {}),
          floorIds,
          specialAccessIds,
        },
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

export async function reorderMediaTypes(
  db: Database,
  actor: Actor,
  input: ReorderInput,
): Promise<void> {
  await db.transaction(async (tx) => {
    const scope = await loadScope(tx, actor)
    for (const id of input.ids) {
      assertTypeInScope(scope, await getMediaType(tx, id))
    }
    await reorderGroup(tx, {
      table: 'media_types',
      ids: input.ids,
      entityType: 'media_type',
      actorId: actor.id,
    })
  })
}

export async function deleteMediaType(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const scope = await loadScope(tx, actor)
      assertTypeInScope(scope, await getMediaType(tx, id))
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

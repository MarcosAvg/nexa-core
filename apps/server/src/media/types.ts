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

export type MediaTypeDto = {
  id: string
  name: string
  description: string | null
  color: string
  sortOrder: number | null
  isActive: boolean
  buildingIds: string[]
  hasFloors: boolean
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
  has_floors: boolean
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
    mt.has_floors, mt.requires_programming, mt.requires_responsiva,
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
    hasFloors: row.has_floors,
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

function buildingsInScope(scope: Scope, ids: string[]): boolean {
  if (scope.hasGlobalScope) return true
  const hasLocation = scope.locationNodeIds.size > 0
  const hasOrg = scope.organizationalUnitIds.size > 0
  if (!hasLocation && !hasOrg) return false
  if (!hasLocation) return true
  return ids.every((id) => scope.locationNodeIds.has(id))
}

function assertTypeInScope(scope: Scope, current: MediaTypeDto): void {
  if (
    !mediaTypeInScope(scope, current.buildingIds) ||
    !buildingsInScope(scope, current.buildingIds)
  ) {
    throw new AppError(404, 'not_found', 'Tipo de medio fuera de alcance')
  }
}

async function validateBuildings(
  db: Executor,
  actor: Actor,
  buildingIds: string[],
): Promise<string[]> {
  const unique = [...new Set(buildingIds)].sort()
  if (unique.length === 0) return []
  const rows = await db.execute(sql`
    select id from public.buildings where id in (
      select jsonb_array_elements_text(${JSON.stringify(unique)}::jsonb)::uuid
    )
  `)
  if (rows.rowCount !== unique.length) {
    throw new AppError(
      422,
      'invalid_building',
      'El edificio indicado no existe',
    )
  }
  const scope = await loadScope(db, actor)
  if (!buildingsInScope(scope, unique)) {
    throw new AppError(404, 'not_found', 'Edificio fuera de alcance')
  }
  return unique
}

async function writeBuildings(
  tx: Executor,
  typeId: string,
  buildingIds: string[],
): Promise<void> {
  await tx.execute(
    sql`delete from public.media_type_buildings where media_type_id = ${typeId}`,
  )
  if (buildingIds.length === 0) return
  await tx.execute(sql`
    insert into public.media_type_buildings (media_type_id, building_id)
    select ${typeId}, jsonb_array_elements_text(${JSON.stringify(buildingIds)}::jsonb)::uuid
  `)
}

export async function createMediaType(
  db: Database,
  actor: Actor,
  input: MediaTypeCreateInput,
): Promise<MediaTypeDto> {
  try {
    return await db.transaction(async (tx) => {
      const buildings = await validateBuildings(tx, actor, input.buildingIds)
      const result = await tx.execute(sql`
        insert into public.media_types (
          name, description, color, has_floors, requires_programming,
          requires_responsiva, requires_identifier
        ) values (
          ${input.name}, ${input.description ?? null}, ${input.color},
          ${input.hasFloors}, ${input.requiresProgramming},
          ${input.requiresResponsiva}, ${input.requiresIdentifier}
        ) returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await writeBuildings(tx, id, buildings)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'media_type',
        entityId: id,
        action: 'created',
        data: { ...input, buildingIds: buildings },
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
    hasFloors: input.hasFloors ?? current.hasFloors,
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
      const buildings = input.buildingIds
        ? await validateBuildings(tx, actor, input.buildingIds)
        : null
      const values = mergedType(current, input)
      await tx.execute(sql`
        update public.media_types set
          name = ${values.name},
          description = ${values.description},
          color = ${values.color},
          is_active = ${values.isActive},
          has_floors = ${values.hasFloors},
          requires_programming = ${values.requiresProgramming},
          requires_responsiva = ${values.requiresResponsiva},
          requires_identifier = ${values.requiresIdentifier}
        where id = ${id}
      `)
      if (buildings) await writeBuildings(tx, id, buildings)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'media_type',
        entityId: id,
        action: 'updated',
        data: { ...input, ...(buildings ? { buildingIds: buildings } : {}) },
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

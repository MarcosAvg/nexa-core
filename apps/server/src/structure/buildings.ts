import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  locationScopeCondition,
  matchesLocation,
  type Scope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { reorderGroup, type ReorderInput } from '../ordering.js'
import type { BuildingInput, BuildingUpdateInput } from './schemas.js'
import {
  referenceMediaTypeIdsForBuilding,
  translateBuildingWriteError,
  validateReferenceMediaTypes,
  writeReferenceMediaTypes,
} from './building-references.js'

export type FloorDto = {
  id: string
  buildingId: string
  name: string
  sortOrder: number | null
  isActive: boolean
}

export type SpecialAccessDto = {
  id: string
  buildingId: string
  name: string
  sortOrder: number | null
  isActive: boolean
}

export type BuildingDto = {
  id: string
  name: string
  sortOrder: number | null
  isActive: boolean
  floors: FloorDto[]
  specialAccesses: SpecialAccessDto[]
  referenceMediaTypeIds: string[]
}

type BuildingRow = {
  id: string
  name: string
  sort_order: number | null
  is_active: boolean
}

type FloorRow = {
  id: string
  building_id: string
  name: string
  sort_order: number | null
  is_active: boolean
}

type SpecialRow = FloorRow

function toFloor(row: FloorRow): FloorDto {
  return {
    id: row.id,
    buildingId: row.building_id,
    name: row.name,
    sortOrder: row.sort_order,
    isActive: row.is_active,
  }
}

function toSpecial(row: SpecialRow): SpecialAccessDto {
  return {
    id: row.id,
    buildingId: row.building_id,
    name: row.name,
    sortOrder: row.sort_order,
    isActive: row.is_active,
  }
}

async function loadBuildingRow(db: Executor, id: string): Promise<BuildingRow> {
  const result = await db.execute(
    sql`select id, name, sort_order, is_active from public.buildings where id = ${id} limit 1`,
  )
  const row = result.rows[0] as BuildingRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Edificio no encontrado')
  return row
}

async function buildingDto(db: Executor, id: string): Promise<BuildingDto> {
  const [building, floors, specials, references] = await Promise.all([
    loadBuildingRow(db, id),
    db.execute(sql`
      select id, building_id, name, sort_order, is_active
      from public.floors where building_id = ${id}
      order by sort_order nulls last, name, id
    `),
    db.execute(sql`
      select id, building_id, name, sort_order, is_active
      from public.special_accesses where building_id = ${id}
      order by sort_order nulls last, name, id
    `),
    referenceMediaTypeIdsForBuilding(db, id),
  ])
  return {
    id: building.id,
    name: building.name,
    sortOrder: building.sort_order,
    isActive: building.is_active,
    floors: (floors.rows as FloorRow[]).map(toFloor),
    specialAccesses: (specials.rows as SpecialRow[]).map(toSpecial),
    referenceMediaTypeIds: references,
  }
}

export async function listBuildings(
  db: Database,
  actor: Actor,
): Promise<BuildingDto[]> {
  const scope = await loadScope(db, actor)
  const result = await db.execute(sql`
    select id from public.buildings
    where ${locationScopeCondition(scope, sql`id`)}
    order by sort_order nulls last, name, id
  `)
  const ids = (result.rows as { id: string }[]).map((row) => row.id)
  return Promise.all(ids.map((id) => buildingDto(db, id)))
}

export type LocationNodeDto = {
  id: string
  parentId: string | null
  nodeTypeId: string
  semanticKind: string
  name: string
  sortOrder: number | null
  hasAccessControl: boolean
  isActive: boolean
}

export async function listLocationNodes(
  db: Database,
  actor: Actor,
): Promise<LocationNodeDto[]> {
  const buildings = await listBuildings(db, actor)
  return buildings.flatMap((building) => [
    {
      id: building.id,
      parentId: null,
      nodeTypeId: 'building',
      semanticKind: 'building',
      name: building.name,
      sortOrder: building.sortOrder,
      hasAccessControl: false,
      isActive: building.isActive,
    },
    ...building.floors.map((floor) => ({
      id: floor.id,
      parentId: building.id,
      nodeTypeId: 'floor',
      semanticKind: 'floor',
      name: floor.name,
      sortOrder: floor.sortOrder,
      hasAccessControl: true,
      isActive: floor.isActive,
    })),
    ...building.specialAccesses.map((special) => ({
      id: special.id,
      parentId: building.id,
      nodeTypeId: 'special_access',
      semanticKind: 'special_access',
      name: special.name,
      sortOrder: special.sortOrder,
      hasAccessControl: true,
      isActive: special.isActive,
    })),
  ])
}

export async function requireScopedBuilding(
  db: Executor,
  scope: Scope,
  id: string,
): Promise<BuildingRow> {
  const building = await loadBuildingRow(db, id)
  if (!matchesLocation(scope, [id])) {
    throw new AppError(404, 'not_found', 'Edificio no encontrado')
  }
  return building
}

export async function createBuilding(
  db: Database,
  actor: Actor,
  input: BuildingInput,
): Promise<BuildingDto> {
  const scope = await loadScope(db, actor)
  if (!scope.hasGlobalScope) {
    throw new AppError(403, 'forbidden', 'Solo un administrador global')
  }
  try {
    return await db.transaction(async (tx) => {
      const created = await tx.execute(sql`
        insert into public.buildings (name, sort_order, is_active)
        values (${input.name}, ${input.sortOrder ?? null}, ${input.isActive})
        returning id
      `)
      const id = (created.rows[0] as { id: string }).id
      const referenceIds = await validateReferenceMediaTypes(
        tx,
        id,
        input.referenceMediaTypeIds,
      )
      await writeReferenceMediaTypes(tx, id, referenceIds)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'building',
        entityId: id,
        action: 'created',
        data: input,
      })
      return buildingDto(tx, id)
    })
  } catch (error) {
    translateBuildingWriteError(error)
  }
}

export async function updateBuilding(
  db: Database,
  actor: Actor,
  id: string,
  input: BuildingUpdateInput,
): Promise<BuildingDto> {
  const scope = await loadScope(db, actor)
  try {
    return await db.transaction(async (tx) => {
      const current = await requireScopedBuilding(tx, scope, id)
      await tx.execute(sql`
        update public.buildings
        set
          name = ${input.name ?? current.name},
          sort_order = ${input.sortOrder === undefined ? current.sort_order : input.sortOrder},
          is_active = ${input.isActive ?? current.is_active}
        where id = ${id}
      `)
      if (input.referenceMediaTypeIds !== undefined) {
        const referenceIds = await validateReferenceMediaTypes(
          tx,
          id,
          input.referenceMediaTypeIds,
        )
        await writeReferenceMediaTypes(tx, id, referenceIds)
      }
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'building',
        entityId: id,
        action: 'updated',
        data: input,
      })
      return buildingDto(tx, id)
    })
  } catch (error) {
    translateBuildingWriteError(error)
  }
}

export async function reorderBuildings(
  db: Database,
  actor: Actor,
  input: ReorderInput,
): Promise<void> {
  const scope = await loadScope(db, actor)
  await db.transaction(async (tx) => {
    for (const id of input.ids) {
      await requireScopedBuilding(tx, scope, id)
    }
    await reorderGroup(tx, {
      table: 'buildings',
      ids: input.ids,
      entityType: 'building',
      actorId: actor.id,
    })
  })
}

export async function deleteBuilding(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  const scope = await loadScope(db, actor)
  await db.transaction(async (tx) => {
    await requireScopedBuilding(tx, scope, id)
    try {
      await tx.execute(sql`delete from public.buildings where id = ${id}`)
    } catch (error) {
      translateBuildingWriteError(error)
    }
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: 'building',
      entityId: id,
      action: 'deleted',
    })
  })
}

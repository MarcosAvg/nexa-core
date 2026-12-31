import { sql } from 'drizzle-orm'

import type { Scope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'

export type FloorAccessGroup = {
  mediaTypeId: string
  floorIds: string[]
}

export type SpecialAccessGroup = {
  mediaTypeId: string
  specialAccessIds: string[]
}

type FloorPair = { mediaTypeId: string; floorId: string }
type SpecialPair = { mediaTypeId: string; specialAccessId: string }

function uniquePairs<T extends 'floorId' | 'specialAccessId'>(
  groups: Array<{ mediaTypeId: string; ids: string[] }>,
  key: T,
): Array<{ mediaTypeId: string } & Record<T, string>> {
  const seen = new Set<string>()
  const pairs: Array<{ mediaTypeId: string } & Record<T, string>> = []
  for (const group of groups) {
    for (const id of group.ids) {
      const composite = `${group.mediaTypeId}:${id}`
      if (seen.has(composite)) continue
      seen.add(composite)
      pairs.push({ mediaTypeId: group.mediaTypeId, [key]: id } as {
        mediaTypeId: string
      } & Record<T, string>)
    }
  }
  return pairs
}

async function validateFloors(
  db: Executor,
  pairs: FloorPair[],
): Promise<Array<{ floorId: string; mediaTypeId: string }>> {
  if (pairs.length === 0) return []
  const result = await db.execute(sql`
    select x."mediaTypeId" as media_type_id, x."floorId" as floor_id,
      f.building_id, exists (
        select 1 from public.media_type_buildings mtb
        where mtb.media_type_id = x."mediaTypeId"
          and mtb.building_id = f.building_id
      ) as applies,
      exists (
        select 1 from public.media_type_floors mtf
        where mtf.media_type_id = x."mediaTypeId"
          and mtf.floor_id = x."floorId"
      ) as allowed
    from jsonb_to_recordset(${JSON.stringify(pairs)}::jsonb)
      as x("mediaTypeId" uuid, "floorId" uuid)
    left join public.floors f on f.id = x."floorId"
  `)
  const rows = result.rows as Array<{
    media_type_id: string
    floor_id: string
    building_id: string | null
    applies: boolean
    allowed: boolean
  }>
  if (rows.some((row) => row.building_id === null)) {
    throw new AppError(422, 'invalid_access_node', 'El piso indicado no existe')
  }
  if (rows.some((row) => !row.applies || !row.allowed)) {
    throw new AppError(
      422,
      'invalid_access_node',
      'El tipo de medio no cubre el piso indicado',
    )
  }
  return rows.map((row) => ({
    floorId: row.floor_id,
    mediaTypeId: row.media_type_id,
  }))
}

async function validateSpecials(
  db: Executor,
  pairs: SpecialPair[],
): Promise<{
  rows: Array<{
    specialAccessId: string
    mediaTypeId: string
    buildingId: string
    allowed: boolean
  }>
  invalid: boolean
}> {
  if (pairs.length === 0) return { rows: [], invalid: false }
  const result = await db.execute(sql`
    select x."mediaTypeId" as media_type_id,
      x."specialAccessId" as special_access_id,
      sa.building_id,
      exists (
        select 1 from public.media_type_buildings mtb
        where mtb.media_type_id = x."mediaTypeId"
          and mtb.building_id = sa.building_id
      ) as applies,
      exists (
        select 1 from public.media_type_special_accesses mts
        where mts.media_type_id = x."mediaTypeId"
          and mts.special_access_id = x."specialAccessId"
      ) as allowed
    from jsonb_to_recordset(${JSON.stringify(pairs)}::jsonb)
      as x("mediaTypeId" uuid, "specialAccessId" uuid)
    left join public.special_accesses sa on sa.id = x."specialAccessId"
  `)
  const rows = result.rows as Array<{
    media_type_id: string
    special_access_id: string
    building_id: string | null
    applies: boolean
    allowed: boolean
  }>
  if (rows.some((row) => row.building_id === null)) {
    throw new AppError(
      422,
      'invalid_access_node',
      'El acceso especial no existe',
    )
  }
  return {
    rows: rows.map((row) => ({
      mediaTypeId: row.media_type_id,
      specialAccessId: row.special_access_id,
      buildingId: row.building_id as string,
      allowed: row.applies && row.allowed,
    })),
    invalid: rows.some((row) => !row.applies || !row.allowed),
  }
}

async function assertBuildingsInScope(
  db: Executor,
  scope: Scope,
  floorPairs: FloorPair[],
  specialBuildingIds: Array<{ buildingId: string }>,
): Promise<void> {
  if (scope.hasGlobalScope) return
  const buildingIds = new Set(specialBuildingIds.map((row) => row.buildingId))
  if (floorPairs.length > 0) {
    const buildings = await db.execute(sql`
      select distinct f.building_id
      from jsonb_to_recordset(${JSON.stringify(floorPairs)}::jsonb)
        as x("floorId" uuid)
      join public.floors f on f.id = x."floorId"
    `)
    for (const row of buildings.rows as Array<{ building_id: string }>) {
      buildingIds.add(row.building_id)
    }
  }
  if ([...buildingIds].some((id) => !scope.locationNodeIds.has(id))) {
    throw new AppError(404, 'not_found', 'Edificio fuera de alcance')
  }
}

export async function validatePersonAccess(
  db: Executor,
  scope: Scope,
  floorAccess: FloorAccessGroup[],
  specialAccess: SpecialAccessGroup[],
): Promise<{
  floorRows: Array<{ floorId: string; mediaTypeId: string }>
  specialRows: Array<{ specialAccessId: string; mediaTypeId: string }>
}> {
  const floorPairs = uniquePairs(
    floorAccess.map((group) => ({
      mediaTypeId: group.mediaTypeId,
      ids: group.floorIds,
    })),
    'floorId',
  ) as FloorPair[]
  const specialPairs = uniquePairs(
    specialAccess.map((group) => ({
      mediaTypeId: group.mediaTypeId,
      ids: group.specialAccessIds,
    })),
    'specialAccessId',
  ) as SpecialPair[]
  const floorRows = await validateFloors(db, floorPairs)
  const specials = await validateSpecials(db, specialPairs)
  await assertBuildingsInScope(
    db,
    scope,
    floorPairs,
    specials.rows.map((row) => ({ buildingId: row.buildingId })),
  )
  if (specials.invalid) {
    throw new AppError(
      422,
      'invalid_access_node',
      'El tipo de medio no cubre el acceso especial indicado',
    )
  }
  return {
    floorRows,
    specialRows: specials.rows.map((row) => ({
      specialAccessId: row.specialAccessId,
      mediaTypeId: row.mediaTypeId,
    })),
  }
}

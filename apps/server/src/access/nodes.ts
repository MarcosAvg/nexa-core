import { sql } from 'drizzle-orm'

import type { Scope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'

export type FloorAccessGroup = {
  mediaTypeId: string
  floorIds: string[]
}

type Pair = { mediaTypeId: string; floorId: string }

function uniquePairs(groups: FloorAccessGroup[]): Pair[] {
  const seen = new Set<string>()
  const pairs: Pair[] = []
  for (const group of groups) {
    for (const floorId of group.floorIds) {
      const key = `${group.mediaTypeId}:${floorId}`
      if (seen.has(key)) continue
      seen.add(key)
      pairs.push({ mediaTypeId: group.mediaTypeId, floorId })
    }
  }
  return pairs
}

async function validatePair(
  db: Executor,
  pairs: Pair[],
): Promise<Array<{ floorId: string; mediaTypeId: string }>> {
  if (pairs.length === 0) return []
  const result = await db.execute(sql`
    select x."mediaTypeId" as media_type_id, x."floorId" as floor_id,
      f.building_id, mt.has_floors,
      exists (
        select 1 from public.media_type_buildings mtb
        where mtb.media_type_id = x."mediaTypeId"
          and mtb.building_id = f.building_id
      ) as applies
    from jsonb_to_recordset(${JSON.stringify(pairs)}::jsonb)
      as x("mediaTypeId" uuid, "floorId" uuid)
    left join public.floors f on f.id = x."floorId"
    left join public.media_types mt on mt.id = x."mediaTypeId"
  `)
  const rows = result.rows as Array<{
    media_type_id: string
    floor_id: string
    building_id: string | null
    has_floors: boolean | null
    applies: boolean
  }>
  if (rows.some((row) => row.building_id === null)) {
    throw new AppError(422, 'invalid_access_node', 'El piso indicado no existe')
  }
  if (rows.some((row) => row.has_floors !== true || row.applies !== true)) {
    throw new AppError(
      422,
      'invalid_access_node',
      'El tipo de medio no aplica al edificio del piso o no habilita pisos',
    )
  }
  return rows.map((row) => ({
    floorId: row.floor_id,
    mediaTypeId: row.media_type_id,
  }))
}

async function validateSpecials(
  db: Executor,
  scope: Scope,
  specialAccessIds: string[],
): Promise<string[]> {
  const specials = [...new Set(specialAccessIds)].sort()
  if (specials.length === 0) return []
  const rows = (
    await db.execute(sql`
      select id, building_id from public.special_accesses
      where id in (
        select jsonb_array_elements_text(${JSON.stringify(specials)}::jsonb)::uuid
      )
    `)
  ).rows as Array<{ id: string; building_id: string }>
  if (rows.length !== specials.length) {
    throw new AppError(
      422,
      'invalid_access_node',
      'El acceso especial no existe',
    )
  }
  if (
    !scope.hasGlobalScope &&
    rows.some((row) => !scope.locationNodeIds.has(row.building_id))
  ) {
    throw new AppError(404, 'not_found', 'Edificio fuera de alcance')
  }
  return specials
}

export async function validatePersonAccess(
  db: Executor,
  scope: Scope,
  floorAccess: FloorAccessGroup[],
  specialAccessIds: string[],
): Promise<{
  floorRows: Array<{ floorId: string; mediaTypeId: string }>
  specials: string[]
}> {
  const floorRows = await validatePair(db, uniquePairs(floorAccess))
  if (!scope.hasGlobalScope) {
    const buildings = await db.execute(sql`
      select distinct f.building_id
      from jsonb_to_recordset(${JSON.stringify(floorRows)}::jsonb)
        as x("floorId" uuid, "mediaTypeId" uuid)
      join public.floors f on f.id = x."floorId"
    `)
    if (
      (buildings.rows as Array<{ building_id: string }>).some(
        (row) => !scope.locationNodeIds.has(row.building_id),
      )
    ) {
      throw new AppError(404, 'not_found', 'Edificio fuera de alcance')
    }
  }
  const specials = await validateSpecials(db, scope, specialAccessIds)
  return { floorRows, specials }
}

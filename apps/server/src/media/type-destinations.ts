import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import type { MediaTypeUpdateInput } from './schemas.js'
import { validateBuildings } from './type-buildings.js'
import type { Actor } from '../auth/authorization.js'

export type DestinationTable = 'floors' | 'special_accesses'

export async function destinationIdsForBuildings(
  db: Executor,
  buildingIds: string[],
): Promise<{ floorIds: string[]; specialAccessIds: string[] }> {
  if (buildingIds.length === 0) return { floorIds: [], specialAccessIds: [] }
  const list = JSON.stringify(buildingIds)
  const floors = await db.execute(sql`
    select id from public.floors where building_id in (
      select jsonb_array_elements_text(${list}::jsonb)::uuid
    )
  `)
  const specials = await db.execute(sql`
    select id from public.special_accesses where building_id in (
      select jsonb_array_elements_text(${list}::jsonb)::uuid
    )
  `)
  return {
    floorIds: (floors.rows as { id: string }[]).map((row) => row.id).sort(),
    specialAccessIds: (specials.rows as { id: string }[])
      .map((row) => row.id)
      .sort(),
  }
}

export async function validateDestinations(input: {
  db: Executor
  table: DestinationTable
  buildingIds: string[]
  ids: string[]
  missingMessage: string
}): Promise<string[]> {
  const unique = [...new Set(input.ids)].sort()
  if (unique.length === 0) return []
  const rows = await input.db.execute(sql`
    select id, building_id from ${sql.raw(`public.${input.table}`)} where id in (
      select jsonb_array_elements_text(${JSON.stringify(unique)}::jsonb)::uuid
    )
  `)
  const found = rows.rows as Array<{ id: string; building_id: string }>
  if (found.length !== unique.length) {
    throw new AppError(422, 'invalid_access_node', input.missingMessage)
  }
  const allowed = new Set(input.buildingIds)
  if (found.some((row) => !allowed.has(row.building_id))) {
    throw new AppError(
      422,
      'invalid_access_node',
      'El destino no pertenece a los edificios del tipo',
    )
  }
  return unique
}

async function filterDestinationsByBuildings(
  db: Executor,
  table: DestinationTable,
  buildingIds: string[],
  ids: string[],
): Promise<string[]> {
  if (ids.length === 0) return []
  const rows = await db.execute(sql`
    select id from ${sql.raw(`public.${table}`)}
    where id in (
      select jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)::uuid
    )
      and building_id in (
        select jsonb_array_elements_text(${JSON.stringify(buildingIds)}::jsonb)::uuid
      )
  `)
  return (rows.rows as { id: string }[]).map((row) => row.id).sort()
}

export async function writeDestinations(
  tx: Executor,
  input: {
    typeId: string
    floorIds: string[]
    specialAccessIds: string[]
  },
): Promise<void> {
  const { typeId, floorIds, specialAccessIds } = input
  await tx.execute(
    sql`delete from public.media_type_floors where media_type_id = ${typeId}`,
  )
  await tx.execute(
    sql`delete from public.media_type_special_accesses where media_type_id = ${typeId}`,
  )
  if (floorIds.length > 0) {
    await tx.execute(sql`
      insert into public.media_type_floors (media_type_id, floor_id)
      select ${typeId}, jsonb_array_elements_text(${JSON.stringify(floorIds)}::jsonb)::uuid
    `)
  }
  if (specialAccessIds.length > 0) {
    await tx.execute(sql`
      insert into public.media_type_special_accesses (media_type_id, special_access_id)
      select ${typeId}, jsonb_array_elements_text(${JSON.stringify(specialAccessIds)}::jsonb)::uuid
    `)
  }
}

export async function resolveUpdateDestinations(input: {
  tx: Executor
  actor: Actor
  current: {
    buildingIds: string[]
    floorIds: string[]
    specialAccessIds: string[]
  }
  input: MediaTypeUpdateInput
}) {
  const { tx, actor, current, input: data } = input
  const buildings = data.buildingIds
    ? await validateBuildings(tx, actor, data.buildingIds)
    : current.buildingIds
  const buildingsChanged = Boolean(data.buildingIds)
  let floorIds = data.floorIds ?? current.floorIds
  let specialAccessIds = data.specialAccessIds ?? current.specialAccessIds
  if (buildingsChanged && data.floorIds === undefined) {
    floorIds = await filterDestinationsByBuildings(
      tx,
      'floors',
      buildings,
      floorIds,
    )
  }
  if (buildingsChanged && data.specialAccessIds === undefined) {
    specialAccessIds = await filterDestinationsByBuildings(
      tx,
      'special_accesses',
      buildings,
      specialAccessIds,
    )
  }
  floorIds = await validateDestinations({
    db: tx,
    table: 'floors',
    buildingIds: buildings,
    ids: floorIds,
    missingMessage: 'El piso indicado no existe',
  })
  specialAccessIds = await validateDestinations({
    db: tx,
    table: 'special_accesses',
    buildingIds: buildings,
    ids: specialAccessIds,
    missingMessage: 'El acceso especial no existe',
  })
  return { buildings, buildingsChanged, floorIds, specialAccessIds }
}

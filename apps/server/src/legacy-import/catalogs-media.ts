import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import { loadRows, putIdMap } from './store.js'
import { deterministicUuid, mapMediaColor } from './transforms.js'

function asText(value: unknown): string {
  return String(value ?? '').trim()
}

function asDate(value: unknown, fallback = new Date()): Date {
  if (value instanceof Date) return value
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  return fallback
}

function allowedBuildingNames(name: string): string[] {
  if (name === 'KONE') return ['Torre Administrativa']
  if (name === 'P2000') return ['Torre Administrativa', 'Pabellón Ciudadano']
  if (name === 'ZKBIO') return ['Biblioteca Central']
  return []
}

async function insertMediaTypeRow(
  tx: Executor,
  row: Record<string, unknown>,
): Promise<void> {
  const id = String(row.id)
  await tx.execute(sql`
    insert into public.media_types (
      id, name, description, color, is_active, sort_order,
      requires_programming, requires_responsiva, requires_identifier,
      created_at, updated_at
    ) values (
      ${id}, ${asText(row.name)}, null, ${mapMediaColor(row.color)}, ${row.active !== false},
      ${row.sort_order ?? null}, ${row.requires_programming !== false},
      ${row.requires_responsiva !== false}, ${row.requires_identifier !== false},
      ${asDate(row.created_at).toISOString()}, ${asDate(row.updated_at).toISOString()}
    )
    on conflict (id) do update set
      name = excluded.name, color = excluded.color,
      is_active = excluded.is_active, sort_order = excluded.sort_order,
      requires_programming = excluded.requires_programming,
      requires_responsiva = excluded.requires_responsiva,
      requires_identifier = excluded.requires_identifier,
      updated_at = excluded.updated_at
  `)
  await putIdMap(tx, {
    sourceTable: 'access_media_types',
    sourceId: String(row.id),
    targetTable: 'media_types',
    targetId: id,
  })
}

async function importTypeBuildings(
  tx: Executor,
  buildings: Record<string, unknown>[],
): Promise<void> {
  const buildingIdByOld = new Map(
    buildings.map((row) => [
      String(row.id),
      deterministicUuid('buildings', String(row.id)),
    ]),
  )
  for (const relation of await loadRows(tx, 'access_media_type_buildings')) {
    const buildingId = buildingIdByOld.get(String(relation.building_id))
    if (!buildingId) continue
    await tx.execute(sql`
      insert into public.media_type_buildings (media_type_id, building_id)
      values (${String(relation.media_type_id)}, ${buildingId}) on conflict do nothing
    `)
  }
}

type DestinationsInput = {
  tx: Executor
  types: Record<string, unknown>[]
  buildings: Record<string, unknown>[]
  floors: Record<string, unknown>[]
  specials: Record<string, unknown>[]
}

async function importTypeDestinations(input: DestinationsInput): Promise<void> {
  const { tx, types, buildings, floors, specials } = input
  for (const type of types) {
    const typeId = String(type.id)
    const name = asText(type.name).toUpperCase()
    const allowedNames = allowedBuildingNames(name)
    const allowedIds = new Set(
      buildings
        .filter((building) => allowedNames.includes(asText(building.name)))
        .map((building) => String(building.id)),
    )
    for (const floor of floors) {
      if (!allowedIds.has(String(floor.building_id))) continue
      const floorId = deterministicUuid('floors', String(floor.id))
      await tx.execute(sql`
        insert into public.media_type_floors (media_type_id, floor_id)
        values (${typeId}, ${floorId}) on conflict do nothing
      `)
    }
    if (name !== 'P2000') continue
    for (const special of specials) {
      const specialId = deterministicUuid(
        'special_accesses',
        String(special.id),
      )
      await tx.execute(sql`
        insert into public.media_type_special_accesses (media_type_id, special_access_id)
        values (${typeId}, ${specialId}) on conflict do nothing
      `)
    }
  }
}

async function importMediaTypes(tx: Executor): Promise<void> {
  const rows = await loadRows(tx, 'access_media_types')
  for (const row of rows) await insertMediaTypeRow(tx, row)
  const buildings = await loadRows(tx, 'buildings')
  await importTypeBuildings(tx, buildings)
  await importTypeDestinations({
    tx,
    types: rows,
    buildings,
    floors: await loadRows(tx, 'floors'),
    specials: await loadRows(tx, 'special_accesses'),
  })
}

export { importMediaTypes }

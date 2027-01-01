import type { Executor } from '../db/client.js'
import { loadRows } from './store.js'
import { deterministicUuid } from './transforms.js'

export function norm(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export type Maps = {
  buildings: Map<string, string>
  floorsById: Map<string, string>
  floorsByKey: Map<string, string>
  units: Map<string, string>
  schedules: Map<string, string>
}

export async function loadMaps(tx: Executor): Promise<Maps> {
  const buildings = new Map(
    (await loadRows(tx, 'buildings')).map((row) => [
      String(row.id),
      deterministicUuid('buildings', String(row.id)),
    ]),
  )
  const floorRows = await loadRows(tx, 'floors')
  const floorsById = new Map(
    floorRows.map((row) => [
      String(row.id),
      deterministicUuid('floors', String(row.id)),
    ]),
  )
  const floorsByKey = new Map(
    floorRows.map((row) => [
      `${String(row.building_id)}:${norm(row.label)}`,
      floorsById.get(String(row.id)) ?? '',
    ]),
  )
  const units = new Map(
    (await loadRows(tx, 'dependencies')).map((row) => [
      String(row.id),
      deterministicUuid('dependencies', String(row.id)),
    ]),
  )
  const schedules = new Map(
    (await loadRows(tx, 'schedules')).map((row) => [
      String(row.id),
      deterministicUuid('schedules', String(row.id)),
    ]),
  )
  return { buildings, floorsById, floorsByKey, units, schedules }
}

export function resolveFloor(
  maps: Maps,
  buildingId: unknown,
  floorLabel: unknown,
): string | null {
  return (
    maps.floorsByKey.get(`${String(buildingId)}:${norm(floorLabel)}`) ?? null
  )
}

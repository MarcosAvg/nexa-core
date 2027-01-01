import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import { loadRows } from './store.js'
import { norm, resolveFloor, type Maps } from './personnel-support.js'
import { deterministicUuid } from './transforms.js'

type ActiveAssignment = { personId: string; mediaTypeId: string }

function activeAssignments(
  assignments: Record<string, unknown>[],
): Map<string, ActiveAssignment> {
  return new Map(
    assignments
      .filter((row) => row.status === 'active')
      .map((row) => [
        String(row.id),
        {
          personId: String(row.person_id),
          mediaTypeId: String(row.media_type_id),
        },
      ]),
  )
}

async function insertFloorPermissions(
  tx: Executor,
  active: Map<string, ActiveAssignment>,
  permissions: Record<string, unknown>[],
  maps: Maps,
): Promise<number> {
  let count = 0
  for (const permission of permissions) {
    const assignment = active.get(String(permission.assignment_id))
    if (!assignment || permission.floor_id == null) continue
    const floorId = maps.floorsById.get(String(permission.floor_id))
    if (!floorId) continue
    const result = await tx.execute(sql`
      insert into public.person_floor_access (person_id, floor_id, media_type_id)
      values (${assignment.personId}, ${floorId}, ${assignment.mediaTypeId})
      on conflict do nothing returning person_id
    `)
    count += result.rowCount ?? 0
  }
  return count
}

function collectSpecialPairs(
  active: Map<string, ActiveAssignment>,
  permissions: Record<string, unknown>[],
): Set<string> {
  const pairs = new Set<string>()
  for (const permission of permissions) {
    if (permission.special_access_id == null) continue
    const assignment = active.get(String(permission.assignment_id))
    if (!assignment) continue
    pairs.add(`${assignment.personId}:${String(permission.special_access_id)}`)
  }
  return pairs
}

async function insertSpecialPermissions(
  tx: Executor,
  pairs: Set<string>,
  mediaTypeId: string,
): Promise<number> {
  let count = 0
  for (const pair of pairs) {
    const [personId, oldSpecialId] = pair.split(':')
    const specialId = deterministicUuid('special_accesses', oldSpecialId ?? '')
    const result = await tx.execute(sql`
      insert into public.person_special_access (person_id, special_access_id, media_type_id)
      values (${personId}, ${specialId}, ${mediaTypeId})
      on conflict do nothing returning person_id
    `)
    count += result.rowCount ?? 0
  }
  return count
}

async function insertZkbioFloor(
  tx: Executor,
  personId: string,
  floorId: string,
  mediaTypeId: string,
): Promise<number> {
  const result = await tx.execute(sql`
    insert into public.person_floor_access (person_id, floor_id, media_type_id)
    values (${personId}, ${floorId}, ${mediaTypeId})
    on conflict do nothing returning person_id
  `)
  return result.rowCount ?? 0
}

type ZkbioContext = {
  tx: Executor
  active: Map<string, ActiveAssignment>
  typeName: Map<string, string>
  zkbioId: string
  maps: Maps
  personnel: Map<string, Record<string, unknown>>
  bibliotecaOldId?: string
  sotanoId: string
}

async function zkbioPeople(context: ZkbioContext): Promise<number> {
  const people = new Set<string>()
  for (const assignment of context.active.values()) {
    if (
      context.typeName.get(assignment.mediaTypeId)?.toUpperCase() === 'ZKBIO'
    ) {
      people.add(assignment.personId)
    }
  }
  let count = 0
  for (const personId of people) {
    count += await insertZkbioFloor(
      context.tx,
      personId,
      context.sotanoId,
      context.zkbioId,
    )
    const person = context.personnel.get(personId)
    if (
      person &&
      String(person.building_id) === context.bibliotecaOldId &&
      person.floor != null
    ) {
      const baseFloor = resolveFloor(
        context.maps,
        person.building_id,
        person.floor,
      )
      if (baseFloor && baseFloor !== context.sotanoId) {
        count += await insertZkbioFloor(
          context.tx,
          personId,
          baseFloor,
          context.zkbioId,
        )
      }
    }
  }
  return count
}

function findSotanoFloor(
  floors: Record<string, unknown>[],
  bibliotecaOldId: unknown,
): Record<string, unknown> | undefined {
  return floors.find(
    (floor) =>
      String(floor.building_id) === String(bibliotecaOldId) &&
      norm(floor.label) === 'sotano',
  )
}

export async function insertAccessProfiles(
  tx: Executor,
  maps: Maps,
): Promise<{ floors: number; specials: number; zkbioFloors: number }> {
  const types = await loadRows(tx, 'access_media_types')
  const typeName = new Map(
    types.map((row) => [String(row.id), String(row.name)]),
  )
  const p2000Id = types.find(
    (row) => String(row.name).toUpperCase() === 'P2000',
  )?.id
  const zkbioId = types.find(
    (row) => String(row.name).toUpperCase() === 'ZKBIO',
  )?.id
  if (!p2000Id || !zkbioId) throw new Error('Faltan tipos P2000/ZKBIO')
  const active = activeAssignments(await loadRows(tx, 'access_assignments'))
  const permissions = await loadRows(tx, 'access_assignment_permissions')
  const floors = await insertFloorPermissions(tx, active, permissions, maps)
  const specials = await insertSpecialPermissions(
    tx,
    collectSpecialPairs(active, permissions),
    String(p2000Id),
  )
  const oldBuildings = await loadRows(tx, 'buildings')
  const bibliotecaOldId = oldBuildings.find(
    (row) => norm(row.name) === norm('Biblioteca Central'),
  )?.id
  const sotanoOld = findSotanoFloor(
    await loadRows(tx, 'floors'),
    bibliotecaOldId,
  )
  const sotanoId = sotanoOld
    ? maps.floorsById.get(String(sotanoOld.id))
    : undefined
  if (!sotanoId) throw new Error('No se encontró el piso Sótano de Biblioteca')
  const personnel = new Map(
    (await loadRows(tx, 'personnel')).map((row) => [String(row.id), row]),
  )
  const zkbioFloors = await zkbioPeople({
    tx,
    active,
    typeName,
    zkbioId: String(zkbioId),
    maps,
    personnel,
    bibliotecaOldId:
      bibliotecaOldId == null ? undefined : String(bibliotecaOldId),
    sotanoId,
  })
  return { floors, specials, zkbioFloors }
}

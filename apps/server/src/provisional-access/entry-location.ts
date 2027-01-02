import { sql } from 'drizzle-orm'

import type { Scope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'

export type EntryPersonRow = {
  id: string
  organizational_unit_id: string
  administrative_status: string
}

export async function requireEntryBuilding(
  db: Executor,
  scope: Scope,
  buildingId: string,
): Promise<void> {
  const result = await db.execute(
    sql`select id from public.buildings where id = ${buildingId} limit 1`,
  )
  if ((result.rowCount ?? 0) === 0) {
    throw new AppError(404, 'not_found', 'Edificio no encontrado')
  }
  const hasLocation = scope.locationNodeIds.size > 0
  if (
    !scope.hasGlobalScope &&
    hasLocation &&
    !scope.locationNodeIds.has(buildingId)
  ) {
    throw new AppError(404, 'not_found', 'Edificio no encontrado')
  }
}

export async function requireEntryFloor(
  db: Executor,
  buildingId: string,
  floorId: string,
): Promise<void> {
  const result = await db.execute(sql`
    select 1 from public.floors
    where id = ${floorId} and building_id = ${buildingId}
    limit 1
  `)
  if ((result.rowCount ?? 0) === 0) {
    throw new AppError(
      422,
      'invalid_location',
      'El piso no pertenece al edificio indicado',
    )
  }
}

export async function requireEntryPerson(
  db: Executor,
  scope: Scope,
  personId: string,
): Promise<EntryPersonRow> {
  const result = await db.execute(sql`
    select id, organizational_unit_id, administrative_status
    from public.personnel where id = ${personId} limit 1
  `)
  const person = result.rows[0] as EntryPersonRow | undefined
  if (!person) throw new AppError(404, 'not_found', 'Persona no encontrada')
  const hasOrg = scope.organizationalUnitIds.size > 0
  if (
    !scope.hasGlobalScope &&
    hasOrg &&
    !scope.organizationalUnitIds.has(person.organizational_unit_id)
  ) {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  return person
}

export async function requireExternalUnit(
  db: Executor,
  scope: Scope,
  unitId: string,
): Promise<void> {
  const result = await db.execute(sql`
    select id from public.organizational_units where id = ${unitId} limit 1
  `)
  if ((result.rowCount ?? 0) === 0) {
    throw new AppError(404, 'not_found', 'Unidad no encontrada')
  }
  const hasOrg = scope.organizationalUnitIds.size > 0
  if (
    !scope.hasGlobalScope &&
    hasOrg &&
    !scope.organizationalUnitIds.has(unitId)
  ) {
    throw new AppError(404, 'not_found', 'Unidad no encontrada')
  }
}

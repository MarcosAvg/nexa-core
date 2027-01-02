import type { Scope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { requireEntryBuilding, requireEntryFloor } from './entry-location.js'
import type {
  ProvisionalEntryExternalInput,
  ProvisionalEntryUpdateInput,
} from './schemas.js'

export type ExistingEntryRow = {
  id: string
  person_id: string | null
  building_id: string
  floor_id: string | null
  organizational_unit_id: string
  external_organizational_unit_id: string | null
}

export type ExternalUpdateValues = {
  firstName: string | null
  lastName: string | null
  employeeNumber: string | null
  organizationalUnitId: string | null
}

export function externalUpdateValues(
  entry: ExistingEntryRow,
  external: ProvisionalEntryExternalInput | undefined,
): ExternalUpdateValues {
  if (!external) {
    return {
      firstName: null,
      lastName: null,
      employeeNumber: null,
      organizationalUnitId: null,
    }
  }
  if (entry.person_id !== null) {
    throw new AppError(
      422,
      'invalid_external_person',
      'El registro corresponde a una persona del inventario',
    )
  }
  return {
    firstName: external.firstName,
    lastName: external.lastName,
    employeeNumber: external.employeeNumber ?? null,
    organizationalUnitId: external.organizationalUnitId,
  }
}

export async function applyEntryLocationUpdate(
  tx: Executor,
  scope: Scope,
  entry: ExistingEntryRow,
  input: ProvisionalEntryUpdateInput,
): Promise<{ buildingId: string; floorId: string | null }> {
  const buildingId = input.buildingId ?? entry.building_id
  if (input.buildingId && input.buildingId !== entry.building_id) {
    await requireEntryBuilding(tx, scope, buildingId)
  }
  const floorId = input.floorId ?? entry.floor_id
  if (input.buildingId || input.floorId) {
    if (!floorId) {
      throw new AppError(422, 'invalid_location', 'Selecciona un piso')
    }
    await requireEntryFloor(tx, buildingId, floorId)
  }
  return { buildingId, floorId }
}

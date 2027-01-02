import type {
  CreateProvisionalEntryInput,
  UpdateProvisionalEntryInput,
} from '../api/provisional-access-api'
import type {
  LookupPerson,
  ProvisionalEntry,
  ProvisionalOptions,
} from '../schemas'

export type LocationValue = { buildingId: string; floorId: string }

export type BuildingOption = ProvisionalOptions['buildings'][number]
export type FloorOption = BuildingOption['floors'][number]

export type ExternalDetails = {
  firstName: string
  lastName: string
  employeeNumber: string
  organizationalUnitId: string
}

export function activeBuildings(options: ProvisionalOptions): BuildingOption[] {
  return options.buildings.filter(
    (building) =>
      building.isActive && building.referenceMediaTypeIds.length > 0,
  )
}

export function editableBuildings(
  options: ProvisionalOptions,
  currentBuildingId?: string,
): BuildingOption[] {
  return options.buildings.filter(
    (building) =>
      (building.isActive && building.referenceMediaTypeIds.length > 0) ||
      building.id === currentBuildingId,
  )
}

export function unitOptions(
  options: ProvisionalOptions,
  current?: { id: string; name: string } | null,
): Array<{ id: string; name: string }> {
  const units = options.organizationalUnits
  if (!current || units.some((unit) => unit.id === current.id)) return units
  return [current, ...units]
}

export function buildingFloors(
  building: BuildingOption | undefined,
  currentFloorId?: string | null,
): FloorOption[] {
  if (!building) return []
  return building.floors.filter(
    (floor) => floor.isActive || floor.id === currentFloorId,
  )
}

export function resolveBuildingId(
  buildings: BuildingOption[],
  preferred: string,
): string {
  if (buildings.some((building) => building.id === preferred)) return preferred
  return buildings[0]?.id ?? ''
}

export function resolveFloorId(
  floors: FloorOption[],
  preferred: string,
): string {
  if (floors.some((floor) => floor.id === preferred)) return preferred
  return floors[0]?.id ?? ''
}

export function personLocation(
  person: LookupPerson,
  options: ProvisionalOptions,
): { buildingId: string; floorId: string } | null {
  const building = activeBuildings(options).find(
    (item) => item.id === person.buildingId,
  )
  if (!building) return null
  const floors = buildingFloors(building)
  return {
    buildingId: building.id,
    floorId: resolveFloorId(floors, person.baseFloorId),
  }
}

export function personDetails(person: LookupPerson): ExternalDetails {
  return {
    firstName: person.firstName,
    lastName: person.lastName,
    employeeNumber: person.employeeNumber ?? '',
    organizationalUnitId: person.organizationalUnitId,
  }
}

export function personSearchTerm(input: {
  firstName: string
  lastName: string
  employeeNumber?: string | null
}): string {
  const name = [input.firstName.trim(), input.lastName.trim()]
    .filter(Boolean)
    .join(' ')
  return name || (input.employeeNumber ?? '').trim()
}

export function createEntryPayload(input: {
  person: LookupPerson | null
  external: ExternalDetails
  buildingId: string
  floorId: string
  reasonId: string
  comments: string
}): CreateProvisionalEntryInput {
  const base = {
    buildingId: input.buildingId,
    floorId: input.floorId,
    reasonId: input.reasonId,
    comments: input.comments.trim() || null,
  }
  if (input.person) return { ...base, personId: input.person.id }
  const employee = input.external.employeeNumber.trim()
  return {
    ...base,
    external: {
      firstName: input.external.firstName.trim(),
      lastName: input.external.lastName.trim(),
      employeeNumber: employee || null,
      organizationalUnitId: input.external.organizationalUnitId,
    },
  }
}

export function updateEntryPayload(input: {
  entry: ProvisionalEntry
  buildingId: string
  floorId: string
  reasonId: string
  comments: string
  external: ExternalDetails
}): UpdateProvisionalEntryInput {
  const payload: UpdateProvisionalEntryInput = {
    buildingId: input.buildingId,
    floorId: input.floorId,
    reasonId: input.reasonId,
    comments: input.comments.trim() || null,
  }
  if (input.entry.personId === null) {
    const employee = input.external.employeeNumber.trim()
    payload.external = {
      firstName: input.external.firstName.trim(),
      lastName: input.external.lastName.trim(),
      employeeNumber: employee || null,
      organizationalUnitId: input.external.organizationalUnitId,
    }
  }
  return payload
}

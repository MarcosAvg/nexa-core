import type {
  PersonAccessOptions,
  PersonAccessPayload,
  Personnel,
} from '../schemas'

export type FloorSelection = Record<string, string[]>
export type SpecialSelection = Record<string, string[]>
export type AccessBuilding = PersonAccessOptions['buildings'][number]
export type AccessMediaType = PersonAccessOptions['mediaTypes'][number]

export function initialFloorSelection(
  accesses: Personnel['floorAccess'],
): FloorSelection {
  const selection: FloorSelection = {}
  for (const item of accesses) {
    selection[item.mediaTypeId] = [
      ...new Set([...(selection[item.mediaTypeId] ?? []), item.floorId]),
    ]
  }
  return selection
}

export function initialSpecialSelection(
  accesses: Personnel['specialAccesses'],
): SpecialSelection {
  const selection: SpecialSelection = {}
  for (const item of accesses) {
    selection[item.mediaTypeId] = [
      ...new Set([
        ...(selection[item.mediaTypeId] ?? []),
        item.specialAccessId,
      ]),
    ]
  }
  return selection
}

function setSelectedIds(
  current: string[],
  ids: string[],
  selected: boolean,
): string[] {
  if (selected) return [...new Set([...current, ...ids])]
  const removed = new Set(ids)
  return current.filter((id) => !removed.has(id))
}

export function setTypeFloors(
  selection: FloorSelection,
  mediaTypeId: string,
  floorIds: string[],
  selected: boolean,
): FloorSelection {
  return {
    ...selection,
    [mediaTypeId]: setSelectedIds(
      selection[mediaTypeId] ?? [],
      floorIds,
      selected,
    ),
  }
}

export function setTypeSpecials(
  selection: SpecialSelection,
  mediaTypeId: string,
  specialIds: string[],
  selected: boolean,
): SpecialSelection {
  return {
    ...selection,
    [mediaTypeId]: setSelectedIds(
      selection[mediaTypeId] ?? [],
      specialIds,
      selected,
    ),
  }
}

export function floorsForType(building: AccessBuilding, type: AccessMediaType) {
  return building.floors.filter((floor) => type.floorIds.includes(floor.id))
}

export function specialsForType(
  building: AccessBuilding,
  type: AccessMediaType,
) {
  return building.specialAccesses.filter((special) =>
    type.specialAccessIds.includes(special.id),
  )
}

export function mediaTypesForBuilding(
  options: PersonAccessOptions,
  building: AccessBuilding,
): AccessMediaType[] {
  return options.mediaTypes.filter(
    (type) =>
      type.buildingIds.includes(building.id) &&
      (floorsForType(building, type).length > 0 ||
        specialsForType(building, type).length > 0),
  )
}

export function accessBuildings(
  options: PersonAccessOptions,
): AccessBuilding[] {
  return options.buildings.filter(
    (building) => mediaTypesForBuilding(options, building).length > 0,
  )
}

export function selectedCountForBuilding(
  building: AccessBuilding,
  mediaTypes: AccessMediaType[],
  floors: FloorSelection,
  specials: SpecialSelection,
): number {
  const selectedFloors = new Set<string>()
  const selectedSpecials = new Set<string>()
  for (const type of mediaTypes) {
    const allowedFloors = new Set(
      floorsForType(building, type).map((floor) => floor.id),
    )
    for (const id of floors[type.id] ?? []) {
      if (allowedFloors.has(id)) selectedFloors.add(id)
    }
    const allowedSpecials = new Set(
      specialsForType(building, type).map((special) => special.id),
    )
    for (const id of specials[type.id] ?? []) {
      if (allowedSpecials.has(id)) selectedSpecials.add(id)
    }
  }
  return selectedFloors.size + selectedSpecials.size
}

export function initialActiveBuildingIds(
  options: PersonAccessOptions,
  floors: FloorSelection,
  specials: SpecialSelection,
): string[] {
  return accessBuildings(options)
    .filter(
      (building) =>
        selectedCountForBuilding(
          building,
          mediaTypesForBuilding(options, building),
          floors,
          specials,
        ) > 0,
    )
    .map((building) => building.id)
}

export function clearBuildingAccess(
  options: PersonAccessOptions,
  building: AccessBuilding,
  floors: FloorSelection,
  specials: SpecialSelection,
) {
  let nextFloors = floors
  let nextSpecials = specials
  for (const type of mediaTypesForBuilding(options, building)) {
    if (type.id in nextFloors) {
      nextFloors = setTypeFloors(
        nextFloors,
        type.id,
        floorsForType(building, type).map((floor) => floor.id),
        false,
      )
    }
    if (type.id in nextSpecials) {
      nextSpecials = setTypeSpecials(
        nextSpecials,
        type.id,
        specialsForType(building, type).map((special) => special.id),
        false,
      )
    }
  }
  return { floors: nextFloors, specials: nextSpecials }
}

export function accessSummary(
  options: PersonAccessOptions,
  floors: FloorSelection,
  specials: SpecialSelection,
) {
  return accessBuildings(options).reduce(
    (summary, building) => {
      const count = selectedCountForBuilding(
        building,
        mediaTypesForBuilding(options, building),
        floors,
        specials,
      )
      return {
        total: summary.total + count,
        buildings: summary.buildings + (count > 0 ? 1 : 0),
      }
    },
    { total: 0, buildings: 0 },
  )
}

export function emptyAccessPayload(): PersonAccessPayload {
  return { floorAccess: [], specialAccess: [] }
}

export function accessPayloadFromPerson(
  person: Personnel,
): PersonAccessPayload {
  const floors = initialFloorSelection(person.floorAccess)
  return accessSelectionsToPayload(
    floors,
    initialSpecialSelection(person.specialAccesses),
  )
}

export function accessPayloadToSelections(payload: PersonAccessPayload): {
  floors: FloorSelection
  specials: SpecialSelection
} {
  const floors: FloorSelection = {}
  for (const group of payload.floorAccess) {
    floors[group.mediaTypeId] = [
      ...new Set([...(floors[group.mediaTypeId] ?? []), ...group.floorIds]),
    ]
  }
  const specials: SpecialSelection = {}
  for (const group of payload.specialAccess) {
    specials[group.mediaTypeId] = [
      ...new Set([
        ...(specials[group.mediaTypeId] ?? []),
        ...group.specialAccessIds,
      ]),
    ]
  }
  return { floors, specials }
}

export function accessSelectionsToPayload(
  floors: FloorSelection,
  specials: SpecialSelection,
): PersonAccessPayload {
  return {
    floorAccess: Object.entries(floors)
      .filter(([, floorIds]) => floorIds.length > 0)
      .map(([mediaTypeId, floorIds]) => ({
        mediaTypeId,
        floorIds: [...new Set(floorIds)],
      })),
    specialAccess: Object.entries(specials)
      .filter(([, specialIds]) => specialIds.length > 0)
      .map(([mediaTypeId, specialAccessIds]) => ({
        mediaTypeId,
        specialAccessIds: [...new Set(specialAccessIds)],
      })),
  }
}

export function sameAccessPayload(
  a: PersonAccessPayload,
  b: PersonAccessPayload,
): boolean {
  const keys = (payload: PersonAccessPayload) =>
    new Set([
      ...payload.floorAccess.flatMap((group) =>
        group.floorIds.map(
          (floorId) => `floor:${group.mediaTypeId}:${floorId}`,
        ),
      ),
      ...payload.specialAccess.flatMap((group) =>
        group.specialAccessIds.map(
          (specialId) => `special:${group.mediaTypeId}:${specialId}`,
        ),
      ),
    ])
  const aKeys = keys(a)
  const bKeys = keys(b)
  return aKeys.size === bKeys.size && [...aKeys].every((key) => bKeys.has(key))
}

export function accessRequiredMediaTypeIds(
  access: PersonAccessPayload,
): string[] {
  return [
    ...new Set([
      ...access.floorAccess
        .filter((group) => group.floorIds.length > 0)
        .map((group) => group.mediaTypeId),
      ...access.specialAccess
        .filter((group) => group.specialAccessIds.length > 0)
        .map((group) => group.mediaTypeId),
    ]),
  ]
}

export function removeMediaTypeFloors(
  access: PersonAccessPayload,
  mediaTypeId: string,
): PersonAccessPayload {
  return {
    floorAccess: access.floorAccess.filter(
      (group) => group.mediaTypeId !== mediaTypeId,
    ),
    specialAccess: access.specialAccess.filter(
      (group) => group.mediaTypeId !== mediaTypeId,
    ),
  }
}

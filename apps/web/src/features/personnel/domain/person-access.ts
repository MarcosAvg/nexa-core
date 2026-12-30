import type {
  PersonAccessOptions,
  PersonAccessPayload,
  Personnel,
} from '../schemas'

export type FloorSelection = Record<string, string[]>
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
): string[] {
  return [...new Set(accesses.map((item) => item.specialAccessId))]
}

export function setSelectedIds(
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

export function mediaTypesForBuilding(
  options: PersonAccessOptions,
  building: AccessBuilding,
): AccessMediaType[] {
  if (building.floors.length === 0) return []
  return options.mediaTypes.filter(
    (type) => type.hasFloors && type.buildingIds.includes(building.id),
  )
}

export function accessBuildings(
  options: PersonAccessOptions,
): AccessBuilding[] {
  return options.buildings.filter(
    (building) =>
      building.specialAccesses.length > 0 ||
      mediaTypesForBuilding(options, building).length > 0,
  )
}

export function selectedCountForBuilding(
  building: AccessBuilding,
  mediaTypes: AccessMediaType[],
  floors: FloorSelection,
  specials: string[],
): number {
  const floorIds = new Set(building.floors.map((floor) => floor.id))
  const typeIds = new Set(mediaTypes.map((type) => type.id))
  const selectedFloors = new Set<string>()
  for (const [typeId, ids] of Object.entries(floors)) {
    if (!typeIds.has(typeId)) continue
    for (const id of ids) {
      if (floorIds.has(id)) selectedFloors.add(id)
    }
  }
  const specialCount = building.specialAccesses.filter((special) =>
    specials.includes(special.id),
  ).length
  return selectedFloors.size + specialCount
}

export function initialActiveBuildingIds(
  options: PersonAccessOptions,
  floors: FloorSelection,
  specials: string[],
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
  specials: string[],
) {
  const floorIds = building.floors.map((floor) => floor.id)
  let nextFloors = floors
  for (const type of mediaTypesForBuilding(options, building)) {
    nextFloors = setTypeFloors(nextFloors, type.id, floorIds, false)
  }
  const specialIds = building.specialAccesses.map((special) => special.id)
  return {
    floors: nextFloors,
    specials: setSelectedIds(specials, specialIds, false),
  }
}

export function accessSummary(
  options: PersonAccessOptions,
  floors: FloorSelection,
  specials: string[],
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
  return { floorAccess: [], specialAccessIds: [] }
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
  specials: string[]
} {
  const floors: FloorSelection = {}
  for (const group of payload.floorAccess) {
    floors[group.mediaTypeId] = [
      ...new Set([...(floors[group.mediaTypeId] ?? []), ...group.floorIds]),
    ]
  }
  return {
    floors,
    specials: [...new Set(payload.specialAccessIds)],
  }
}

export function accessSelectionsToPayload(
  floors: FloorSelection,
  specials: string[],
): PersonAccessPayload {
  return {
    floorAccess: Object.entries(floors)
      .filter(([, floorIds]) => floorIds.length > 0)
      .map(([mediaTypeId, floorIds]) => ({
        mediaTypeId,
        floorIds: [...new Set(floorIds)],
      })),
    specialAccessIds: [...new Set(specials)],
  }
}

export function sameAccessPayload(
  a: PersonAccessPayload,
  b: PersonAccessPayload,
): boolean {
  const floorKeys = (payload: PersonAccessPayload) =>
    new Set(
      payload.floorAccess.flatMap((group) =>
        group.floorIds.map((floorId) => `${group.mediaTypeId}:${floorId}`),
      ),
    )
  const aFloors = floorKeys(a)
  const bFloors = floorKeys(b)
  const sameFloors =
    aFloors.size === bFloors.size &&
    [...aFloors].every((key) => bFloors.has(key))
  const aSpecials = new Set(a.specialAccessIds)
  const bSpecials = new Set(b.specialAccessIds)
  return (
    sameFloors &&
    aSpecials.size === bSpecials.size &&
    [...aSpecials].every((id) => bSpecials.has(id))
  )
}

export function accessRequiredMediaTypeIds(
  access: PersonAccessPayload,
): string[] {
  return [
    ...new Set(
      access.floorAccess
        .filter((group) => group.floorIds.length > 0)
        .map((group) => group.mediaTypeId),
    ),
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
    specialAccessIds: access.specialAccessIds,
  }
}

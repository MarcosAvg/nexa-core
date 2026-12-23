import type {
  PersonAccessOptions,
  PersonAccessPayload,
  Personnel,
} from '@/features/personnel'

export type AccessDiff = {
  addedFloors: string[]
  removedFloors: string[]
  addedSpecials: string[]
  removedSpecials: string[]
}

function currentFloorLabels(person: Personnel, options: PersonAccessOptions) {
  const buildings = new Map(options.buildings.map((b) => [b.id, b]))
  const types = new Map(options.mediaTypes.map((t) => [t.id, t.name]))
  return new Set(
    person.floorAccess.map((item) => {
      const building = buildings.get(item.buildingId)
      const floor = building?.floors.find((f) => f.id === item.floorId)
      const buildingName = building?.name ?? item.buildingName
      const floorName = floor?.name ?? item.floorName
      const typeName = types.get(item.mediaTypeId) ?? item.mediaTypeName
      return `${buildingName} · ${floorName} (${typeName})`
    }),
  )
}

function requestedFloors(
  requested: PersonAccessPayload,
  options: PersonAccessOptions,
) {
  const types = new Map(options.mediaTypes.map((t) => [t.id, t.name]))
  return new Set(
    requested.floorAccess.flatMap((group) =>
      group.floorIds.flatMap((floorId) => {
        const building = options.buildings.find((item) =>
          item.floors.some((floor) => floor.id === floorId),
        )
        const floor = building?.floors.find((item) => item.id === floorId)
        if (!building || !floor) return []
        const typeName = types.get(group.mediaTypeId) ?? group.mediaTypeId
        return [`${building.name} · ${floor.name} (${typeName})`]
      }),
    ),
  )
}

function specialName(options: PersonAccessOptions, id: string) {
  for (const building of options.buildings) {
    const special = building.specialAccesses.find((item) => item.id === id)
    if (special) return `${building.name} · ${special.name}`
  }
  return id
}

export function accessDiff(
  person: Personnel,
  requested: PersonAccessPayload,
  options: PersonAccessOptions,
): AccessDiff {
  const currentFloors = currentFloorLabels(person, options)
  const nextFloors = requestedFloors(requested, options)
  const currentSpecials = new Set(
    person.specialAccesses.map((item) => item.specialAccessId),
  )
  const nextSpecials = new Set(requested.specialAccessIds)
  return {
    addedFloors: [...nextFloors].filter((label) => !currentFloors.has(label)),
    removedFloors: [...currentFloors].filter((label) => !nextFloors.has(label)),
    addedSpecials: [...nextSpecials]
      .filter((id) => !currentSpecials.has(id))
      .map((id) => specialName(options, id)),
    removedSpecials: [...currentSpecials]
      .filter((id) => !nextSpecials.has(id))
      .map((id) => specialName(options, id)),
  }
}

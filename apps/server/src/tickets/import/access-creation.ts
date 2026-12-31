import type { BuildingDto } from '../../structure/buildings.js'
import type { ImportCatalog } from './catalog.js'
import type { AccessEntry, PersonAccessPayload } from './access-types.js'
import { resolveFloors, resolveSpecials } from './access-helpers.js'

type CreationAccess = {
  access?: PersonAccessPayload
  entries: AccessEntry[]
  errors: string[]
}

function floorGroups(
  catalog: ImportCatalog,
  fields: Record<string, string>,
  errors: string[],
): {
  floorAccess: PersonAccessPayload['floorAccess']
  entries: AccessEntry[]
} {
  const byType = new Map<string, string[]>()
  const entries: AccessEntry[] = []
  for (const mediaType of catalog.mediaTypes) {
    for (const building of catalog.buildings) {
      const raw = fields[`floorAccess:${mediaType.id}:${building.id}`] ?? ''
      if (!raw.trim()) continue
      const floorIds = resolveFloors(building, raw, errors, {
        ids: mediaType.floorIds,
        label: mediaType.name,
      })
      if (!floorIds || floorIds.length === 0) continue
      byType.set(mediaType.id, [
        ...new Set([...(byType.get(mediaType.id) ?? []), ...floorIds]),
      ])
      entries.push({
        label: `Pisos ${mediaType.name} · ${building.name}`,
        value: namesForFloors(building, floorIds),
      })
    }
  }
  return {
    floorAccess: [...byType].map(([mediaTypeId, floorIds]) => ({
      mediaTypeId,
      floorIds,
    })),
    entries,
  }
}

function namesForFloors(building: BuildingDto, floorIds: string[]): string {
  return floorIds
    .map((id) => building.floors.find((floor) => floor.id === id)?.name ?? id)
    .join(', ')
}

function specialGroups(
  catalog: ImportCatalog,
  fields: Record<string, string>,
  errors: string[],
): {
  specialAccess: PersonAccessPayload['specialAccess']
  entries: AccessEntry[]
} {
  const byType = new Map<string, string[]>()
  const entries: AccessEntry[] = []
  for (const mediaType of catalog.mediaTypes) {
    for (const building of catalog.buildings) {
      const raw = fields[`specialAccess:${mediaType.id}:${building.id}`] ?? ''
      if (!raw.trim()) continue
      const items = resolveSpecials(building, raw, errors, {
        ids: mediaType.specialAccessIds,
        label: mediaType.name,
      })
      if (!items || items.length === 0) continue
      byType.set(mediaType.id, [
        ...new Set([
          ...(byType.get(mediaType.id) ?? []),
          ...items.map((item) => item.id),
        ]),
      ])
      entries.push({
        label: `Accesos especiales ${mediaType.name} · ${building.name}`,
        value: items.map((item) => item.name).join(', '),
      })
    }
  }
  return {
    specialAccess: [...byType].map(([mediaTypeId, specialAccessIds]) => ({
      mediaTypeId,
      specialAccessIds,
    })),
    entries,
  }
}

export function buildCreationAccess(input: {
  catalog: ImportCatalog
  fields: Record<string, string>
}): CreationAccess {
  const { catalog, fields } = input
  const errors: string[] = []
  const floors = floorGroups(catalog, fields, errors)
  const specials = specialGroups(catalog, fields, errors)
  const entries = [...floors.entries, ...specials.entries]
  const hasAccess =
    floors.floorAccess.length > 0 || specials.specialAccess.length > 0
  return {
    ...(hasAccess
      ? {
          access: {
            floorAccess: floors.floorAccess,
            specialAccess: specials.specialAccess,
          },
        }
      : {}),
    entries,
    errors,
  }
}

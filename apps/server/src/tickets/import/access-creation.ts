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
  building: BuildingDto,
  fields: Record<string, string>,
  errors: string[],
): {
  floorAccess: PersonAccessPayload['floorAccess']
  entries: AccessEntry[]
} {
  const floorAccess: PersonAccessPayload['floorAccess'] = []
  const entries: AccessEntry[] = []
  for (const mediaType of catalog.mediaTypes) {
    if (!mediaType.hasFloors) continue
    const raw = fields[`floorAccess:${mediaType.id}`] ?? ''
    if (!raw.trim()) continue
    const floorIds = resolveFloors(building, raw, errors)
    if (!floorIds || floorIds.length === 0) continue
    floorAccess.push({ mediaTypeId: mediaType.id, floorIds })
    entries.push({
      label: `Pisos ${mediaType.name}`,
      value: namesForFloors(building, floorIds),
    })
  }
  return { floorAccess, entries }
}

function namesForFloors(building: BuildingDto, floorIds: string[]): string {
  return floorIds
    .map((id) => building.floors.find((floor) => floor.id === id)?.name ?? id)
    .join(', ')
}

function specialAccess(
  building: BuildingDto,
  raw: string,
  errors: string[],
): { ids: string[]; entry: AccessEntry | null } {
  if (!raw.trim()) return { ids: [], entry: null }
  const items = resolveSpecials(building, raw, errors)
  if (!items) return { ids: [], entry: null }
  return {
    ids: items.map((item) => item.id),
    entry: {
      label: 'Accesos especiales',
      value: items.map((item) => item.name).join(', '),
    },
  }
}

export function buildCreationAccess(input: {
  catalog: ImportCatalog
  building: BuildingDto
  fields: Record<string, string>
}): CreationAccess {
  const { catalog, building, fields } = input
  const errors: string[] = []
  const floors = floorGroups(catalog, building, fields, errors)
  const specials = specialAccess(building, fields.specialAccesses ?? '', errors)
  const entries = [...floors.entries]
  if (specials.entry) entries.push(specials.entry)
  const hasAccess = floors.floorAccess.length > 0 || specials.ids.length > 0
  return {
    ...(hasAccess
      ? {
          access: {
            floorAccess: floors.floorAccess,
            specialAccessIds: specials.ids,
          },
        }
      : {}),
    entries,
    errors,
  }
}

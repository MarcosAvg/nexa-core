import type { BuildingDto } from '../../structure/buildings.js'
import type { PersonnelDto } from '../../personnel/service.js'
import type { ImportCatalog } from './catalog.js'
import type {
  AccessChange,
  AccessContext,
  AccessEntry,
  ModificationAccessResult,
  PersonAccessPayload,
  SpecialMap,
} from './access-types.js'
import {
  accessOperation,
  diffChange,
  namesFor,
  nextSet,
  resolveFloors,
  type AccessAction,
} from './access-helpers.js'
import { computeSpecials } from './access-modification-specials.js'

type FloorMap = Map<string, Set<string>>

function initialFloors(person: PersonnelDto): FloorMap {
  const final: FloorMap = new Map()
  for (const item of person.floorAccess) {
    const set = final.get(item.mediaTypeId) ?? new Set<string>()
    set.add(item.floorId)
    final.set(item.mediaTypeId, set)
  }
  return final
}

function floorNameMap(person: PersonnelDto, catalog: ImportCatalog) {
  const names = new Map<string, string>()
  for (const item of person.floorAccess) names.set(item.floorId, item.floorName)
  for (const building of catalog.buildings) {
    for (const floor of building.floors) names.set(floor.id, floor.name)
  }
  return names
}

function buildingFloorIds(building: BuildingDto): Set<string> {
  return new Set(building.floors.map((floor) => floor.id))
}

function floorsInBuilding(
  final: FloorMap,
  mediaTypeId: string,
  building: BuildingDto,
): Set<string> {
  const ids = buildingFloorIds(building)
  return new Set(
    [...(final.get(mediaTypeId) ?? [])].filter((id) => ids.has(id)),
  )
}

function replaceInBuilding(input: {
  final: FloorMap
  mediaTypeId: string
  before: Set<string>
  after: Set<string>
}): void {
  const { final, mediaTypeId, before, after } = input
  const next = new Set(final.get(mediaTypeId) ?? [])
  for (const id of before) next.delete(id)
  for (const id of after) next.add(id)
  final.set(mediaTypeId, next)
}

function allowedFloorBuildings(
  catalog: ImportCatalog,
  mediaType: ImportCatalog['mediaTypes'][number],
) {
  return catalog.buildings.filter((building) =>
    building.floors.some((floor) => mediaType.floorIds.includes(floor.id)),
  )
}

function floorSources(input: {
  mediaType: ImportCatalog['mediaTypes'][number]
  buildings: BuildingDto[]
  fields: Record<string, string>
}) {
  const { mediaType, buildings, fields } = input
  return buildings
    .map((building) => ({
      building,
      raw: fields[`floorAccess:${mediaType.id}:${building.id}`] ?? '',
    }))
    .filter((source) => source.raw.trim().length > 0)
}

function floorTargets(input: {
  sources: Array<{ building: BuildingDto; raw: string }>
  buildings: BuildingDto[]
}) {
  if (input.sources.length > 0) return input.sources
  return input.buildings.map((building) => ({ building, raw: '' }))
}

function applyFloorTarget(input: {
  mediaType: ImportCatalog['mediaTypes'][number]
  building: BuildingDto
  raw: string
  action: AccessAction
  final: FloorMap
  names: Map<string, string>
  errors: string[]
  changes: AccessChange[]
}): void {
  const { mediaType, building, raw, action, final, names, errors, changes } =
    input
  const listed =
    raw.trim().length > 0
      ? resolveFloors(building, raw, errors, {
          ids: mediaType.floorIds,
          label: mediaType.name,
        })
      : []
  if (!listed) return
  const before = floorsInBuilding(final, mediaType.id, building)
  const after =
    action === 'reemplazar' ? new Set(listed) : nextSet(before, listed, action)
  replaceInBuilding({ final, mediaTypeId: mediaType.id, before, after })
  const change = diffChange(
    `${mediaType.name} · ${building.name}`,
    before,
    after,
    names,
  )
  if (change) changes.push(change)
}

function applyFloorType(input: {
  catalog: ImportCatalog
  mediaType: ImportCatalog['mediaTypes'][number]
  fields: Record<string, string>
  final: FloorMap
  names: Map<string, string>
  errors: string[]
  changes: AccessChange[]
}): boolean {
  const { catalog, mediaType, fields, final, names, errors, changes } = input
  const buildings = allowedFloorBuildings(catalog, mediaType)
  const sources = floorSources({ mediaType, buildings, fields })
  const rawAction = fields[`mediaAction:${mediaType.id}`] ?? ''
  if (!rawAction.trim() && sources.length === 0) return false
  const op = accessOperation({
    rawAction,
    rawList: sources.length > 0 ? 'x' : '',
    label: mediaType.name,
    itemLabel: 'pisos',
    errors,
  })
  if (!op.action) return true
  for (const target of floorTargets({ sources, buildings })) {
    applyFloorTarget({
      mediaType,
      building: target.building,
      raw: target.raw,
      action: op.action,
      final,
      names,
      errors,
      changes,
    })
  }
  return true
}

function computeFloors(input: {
  person: PersonnelDto
  catalog: ImportCatalog
  fields: Record<string, string>
  errors: string[]
}): {
  final: FloorMap
  changes: AccessChange[]
  touched: boolean
  names: Map<string, string>
} {
  const { person, catalog, fields, errors } = input
  const final = initialFloors(person)
  const names = floorNameMap(person, catalog)
  const changes: AccessChange[] = []
  let touched = false
  for (const mediaType of catalog.mediaTypes) {
    const applied = applyFloorType({
      catalog,
      mediaType,
      fields,
      final,
      names,
      errors,
      changes,
    })
    if (applied) touched = true
  }
  return { final, changes, touched, names }
}

function mediaTypeName(
  id: string,
  catalog: ImportCatalog,
  person: PersonnelDto,
): string {
  return (
    catalog.mediaTypes.find((type) => type.id === id)?.name ??
    person.floorAccess.find((item) => item.mediaTypeId === id)?.mediaTypeName ??
    person.specialAccesses.find((item) => item.mediaTypeId === id)
      ?.mediaTypeName ??
    id
  )
}

function finalAccessEntries(input: {
  catalog: ImportCatalog
  finalFloors: FloorMap
  finalSpecials: SpecialMap
  names: Map<string, string>
  person: PersonnelDto
}): AccessEntry[] {
  const parts: string[] = []
  for (const [mediaTypeId, floorIds] of input.finalFloors) {
    if (floorIds.size === 0) continue
    const label = mediaTypeName(mediaTypeId, input.catalog, input.person)
    parts.push(`${label}: ${namesFor(floorIds, input.names).join(', ')}`)
  }
  const specialsByType = new Map<string, string[]>()
  for (const item of input.finalSpecials.values()) {
    const list = specialsByType.get(item.mediaTypeId) ?? []
    list.push(item.name)
    specialsByType.set(item.mediaTypeId, list)
  }
  for (const [mediaTypeId, names] of specialsByType) {
    const label = mediaTypeName(mediaTypeId, input.catalog, input.person)
    parts.push(
      `Accesos especiales ${label}: ${[...new Set(names)].sort().join(', ')}`,
    )
  }
  return [
    {
      label: 'Accesos resultantes',
      value: parts.length > 0 ? parts.join(' | ') : 'Sin accesos',
    },
  ]
}

function payloadFor(
  floors: FloorMap,
  specials: SpecialMap,
  touched: boolean,
): PersonAccessPayload | null {
  if (!touched) return null
  const floorAccess = [...floors.entries()]
    .filter(([, ids]) => ids.size > 0)
    .map(([mediaTypeId, ids]) => ({ mediaTypeId, floorIds: [...ids] }))
  const grouped = new Map<string, string[]>()
  for (const [key, item] of specials) {
    const id = key.split(':')[1] as string
    const ids = grouped.get(item.mediaTypeId) ?? []
    ids.push(id)
    grouped.set(item.mediaTypeId, ids)
  }
  return {
    floorAccess,
    specialAccess: [...grouped].map(([mediaTypeId, specialAccessIds]) => ({
      mediaTypeId,
      specialAccessIds,
    })),
  }
}

export function buildModificationAccess(
  input: AccessContext & { fields: Record<string, string> },
): ModificationAccessResult {
  const errors: string[] = []
  const floors = computeFloors({ ...input, errors })
  const specials = computeSpecials({ ...input, errors })
  const accessChanges = [...floors.changes, ...specials.changes]
  const touched = floors.touched || specials.touched
  const entries = touched
    ? finalAccessEntries({
        catalog: input.catalog,
        finalFloors: floors.final,
        finalSpecials: specials.final,
        names: floors.names,
        person: input.person,
      })
    : []
  return {
    access: payloadFor(floors.final, specials.final, touched),
    accessChanges,
    entries,
    errors,
    hasChange: accessChanges.length > 0,
  }
}

import type { BuildingDto } from '../../structure/buildings.js'
import type { ImportCatalog } from './catalog.js'
import type { PersonnelDto } from '../../personnel/service.js'
import type { AccessChange, SpecialMap } from './access-types.js'
import {
  accessOperation,
  diffChange,
  nextSet,
  resolveSpecials,
  type AccessAction,
} from './access-helpers.js'

function specialKey(mediaTypeId: string, specialId: string): string {
  return `${mediaTypeId}:${specialId}`
}

function initialSpecials(person: PersonnelDto): SpecialMap {
  const final: SpecialMap = new Map()
  for (const item of person.specialAccesses) {
    final.set(specialKey(item.mediaTypeId, item.specialAccessId), {
      name: item.name,
      buildingId: item.buildingId,
      mediaTypeId: item.mediaTypeId,
    })
  }
  return final
}

function specialIdsInBuilding(
  current: SpecialMap,
  mediaTypeId: string,
  buildingId: string,
): Set<string> {
  return new Set(
    [...current.entries()]
      .filter(
        ([, item]) =>
          item.mediaTypeId === mediaTypeId && item.buildingId === buildingId,
      )
      .map(([key]) => key.split(':')[1] as string),
  )
}

function allowedSpecialBuildings(
  catalog: ImportCatalog,
  mediaType: ImportCatalog['mediaTypes'][number],
) {
  return catalog.buildings.filter((building) =>
    building.specialAccesses.some((special) =>
      mediaType.specialAccessIds.includes(special.id),
    ),
  )
}

function specialSources(input: {
  mediaType: ImportCatalog['mediaTypes'][number]
  buildings: BuildingDto[]
  fields: Record<string, string>
}) {
  const { mediaType, buildings, fields } = input
  return buildings
    .map((building) => ({
      building,
      raw: fields[`specialAccess:${mediaType.id}:${building.id}`] ?? '',
    }))
    .filter((source) => source.raw.trim().length > 0)
}

function specialTargets(input: {
  sources: Array<{ building: BuildingDto; raw: string }>
  buildings: BuildingDto[]
}) {
  if (input.sources.length > 0) return input.sources
  return input.buildings.map((building) => ({ building, raw: '' }))
}

function specialNames(
  final: SpecialMap,
  listed: Array<{ id: string; name: string }>,
) {
  const names = new Map(
    [...final.entries()].map(([key, item]) => [
      key.split(':')[1] as string,
      item.name,
    ]),
  )
  for (const item of listed) names.set(item.id, item.name)
  return names
}

function removeStaleSpecials(
  final: SpecialMap,
  mediaTypeId: string,
  buildingId: string,
  after: Set<string>,
): void {
  for (const [key, item] of [...final.entries()]) {
    if (item.mediaTypeId !== mediaTypeId || item.buildingId !== buildingId) {
      continue
    }
    if (!after.has(key.split(':')[1] as string)) final.delete(key)
  }
}

function applySpecialTarget(input: {
  mediaType: ImportCatalog['mediaTypes'][number]
  building: BuildingDto
  raw: string
  action: AccessAction
  final: SpecialMap
  errors: string[]
  changes: AccessChange[]
}): void {
  const { mediaType, building, raw, action, final, errors, changes } = input
  const listed =
    raw.trim().length > 0
      ? resolveSpecials(building, raw, errors, {
          ids: mediaType.specialAccessIds,
          label: mediaType.name,
        })
      : []
  if (!listed) return
  const before = specialIdsInBuilding(final, mediaType.id, building.id)
  const after =
    action === 'reemplazar'
      ? new Set(listed.map((item) => item.id))
      : nextSet(
          before,
          listed.map((item) => item.id),
          action,
        )
  const names = specialNames(final, listed)
  removeStaleSpecials(final, mediaType.id, building.id, after)
  for (const item of listed) {
    if (!after.has(item.id)) continue
    final.set(specialKey(mediaType.id, item.id), {
      name: item.name,
      buildingId: building.id,
      mediaTypeId: mediaType.id,
    })
  }
  const change = diffChange(
    `Accesos especiales ${mediaType.name} · ${building.name}`,
    before,
    after,
    names,
  )
  if (change) changes.push(change)
}

function applySpecialType(input: {
  catalog: ImportCatalog
  mediaType: ImportCatalog['mediaTypes'][number]
  fields: Record<string, string>
  final: SpecialMap
  errors: string[]
  changes: AccessChange[]
}): boolean {
  const { catalog, mediaType, fields, final, errors, changes } = input
  const buildings = allowedSpecialBuildings(catalog, mediaType)
  const sources = specialSources({ mediaType, buildings, fields })
  const rawAction = fields[`specialAction:${mediaType.id}`] ?? ''
  if (!rawAction.trim() && sources.length === 0) return false
  const op = accessOperation({
    rawAction,
    rawList: sources.length > 0 ? 'x' : '',
    label: `accesos especiales ${mediaType.name}`,
    itemLabel: 'accesos especiales',
    errors,
  })
  if (!op.action) return true
  for (const target of specialTargets({ sources, buildings })) {
    applySpecialTarget({
      mediaType,
      building: target.building,
      raw: target.raw,
      action: op.action,
      final,
      errors,
      changes,
    })
  }
  return true
}

export function computeSpecials(input: {
  person: PersonnelDto
  catalog: ImportCatalog
  fields: Record<string, string>
  errors: string[]
}): {
  final: SpecialMap
  changes: AccessChange[]
  touched: boolean
} {
  const { person, catalog, fields, errors } = input
  const final = initialSpecials(person)
  const changes: AccessChange[] = []
  let touched = false
  for (const mediaType of catalog.mediaTypes) {
    const applied = applySpecialType({
      catalog,
      mediaType,
      fields,
      final,
      errors,
      changes,
    })
    if (applied) touched = true
  }
  return { final, changes, touched }
}

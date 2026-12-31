import type { BuildingDto } from '../../structure/buildings.js'
import type { MediaTypeDto } from '../../media/types.js'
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
  diffChange,
  namesFor,
  parseAction,
  resolveFloors,
  resolveSpecials,
  type AccessAction,
} from './access-helpers.js'

function initialFloors(person: PersonnelDto): Map<string, Set<string>> {
  const final = new Map<string, Set<string>>()
  for (const item of person.floorAccess) {
    const set = final.get(item.mediaTypeId) ?? new Set<string>()
    set.add(item.floorId)
    final.set(item.mediaTypeId, set)
  }
  return final
}

function floorNameMap(person: PersonnelDto, building: BuildingDto) {
  const names = new Map<string, string>()
  for (const item of person.floorAccess) names.set(item.floorId, item.floorName)
  for (const floor of building.floors) names.set(floor.id, floor.name)
  return names
}

function nextFloorSet(
  before: Set<string>,
  listed: string[],
  action: AccessAction,
): Set<string> {
  if (action === 'reemplazar') return new Set(listed)
  if (action === 'agregar') return new Set([...before, ...listed])
  return new Set([...before].filter((id) => !listed.includes(id)))
}

function floorOperation(
  mediaType: MediaTypeDto,
  fields: Record<string, string>,
  errors: string[],
): { touched: boolean; action?: AccessAction; rawFloors?: string } {
  const rawAction = fields[`mediaAction:${mediaType.id}`] ?? ''
  const rawFloors = fields[`floorAccess:${mediaType.id}`] ?? ''
  if (!rawAction.trim() && !rawFloors.trim()) return { touched: false }
  if (!rawAction.trim()) {
    errors.push(`Indica la acción para ${mediaType.name}`)
    return { touched: true }
  }
  const parsed = parseAction(rawAction, mediaType.name)
  if (!parsed.action) {
    errors.push(parsed.error ?? `Acción inválida para ${mediaType.name}`)
    return { touched: true }
  }
  if (parsed.action !== 'reemplazar' && !rawFloors.trim()) {
    errors.push(`Indica pisos para ${mediaType.name}`)
    return { touched: true }
  }
  return { touched: true, action: parsed.action, rawFloors }
}

function applyFloorAction(input: {
  mediaType: MediaTypeDto
  fields: Record<string, string>
  before: Set<string>
  building: BuildingDto
  errors: string[]
}): { after: Set<string> | null; touched: boolean } {
  const { mediaType, fields, before, building, errors } = input
  const operation = floorOperation(mediaType, fields, errors)
  if (!operation.touched) return { after: null, touched: false }
  if (!operation.action) return { after: null, touched: true }
  const listed = resolveFloors(building, operation.rawFloors ?? '', errors)
  if (!listed) return { after: null, touched: true }
  return {
    after: nextFloorSet(before, listed, operation.action),
    touched: true,
  }
}

function computeFloors(input: {
  person: PersonnelDto
  catalog: ImportCatalog
  building: BuildingDto
  fields: Record<string, string>
  errors: string[]
}): {
  final: Map<string, Set<string>>
  changes: AccessChange[]
  touched: boolean
  names: Map<string, string>
} {
  const { person, catalog, building, fields, errors } = input
  const final = initialFloors(person)
  const names = floorNameMap(person, building)
  const changes: AccessChange[] = []
  let touched = false
  for (const mediaType of catalog.mediaTypes) {
    if (!mediaType.hasFloors) continue
    const before = new Set(final.get(mediaType.id) ?? [])
    const result = applyFloorAction({
      mediaType,
      fields,
      before,
      building,
      errors,
    })
    if (!result.touched) continue
    touched = true
    if (!result.after) continue
    const change = diffChange(mediaType.name, before, result.after, names)
    if (change) changes.push(change)
    final.set(mediaType.id, result.after)
  }
  return { final, changes, touched, names }
}

function initialSpecials(person: PersonnelDto): SpecialMap {
  const final: SpecialMap = new Map()
  for (const item of person.specialAccesses) {
    final.set(item.specialAccessId, {
      name: item.name,
      buildingId: item.buildingId,
    })
  }
  return final
}

function nextSpecialIds(input: {
  before: Set<string>
  listed: Set<string>
  current: SpecialMap
  buildingId: string
  action: AccessAction
}): Set<string> {
  const { before, listed, current, buildingId, action } = input
  if (action === 'agregar') return new Set([...before, ...listed])
  if (action === 'quitar') {
    return new Set([...before].filter((id) => !listed.has(id)))
  }
  const kept = [...current.entries()]
    .filter(([, item]) => item.buildingId !== buildingId)
    .map(([id]) => id)
  return new Set([...kept, ...listed])
}

function specialOperation(
  fields: Record<string, string>,
  errors: string[],
): { touched: boolean; action?: AccessAction; rawList?: string } {
  const rawAction = fields.specialAction ?? ''
  const rawList = fields.specialAccesses ?? ''
  if (!rawAction.trim() && !rawList.trim()) return { touched: false }
  if (!rawAction.trim()) {
    errors.push('Indica la acción para accesos especiales')
    return { touched: true }
  }
  const parsed = parseAction(rawAction, 'accesos especiales')
  if (!parsed.action) {
    errors.push(parsed.error ?? 'Acción inválida para accesos especiales')
    return { touched: true }
  }
  if (parsed.action !== 'reemplazar' && !rawList.trim()) {
    errors.push('Indica accesos especiales para aplicar la acción')
    return { touched: true }
  }
  return { touched: true, action: parsed.action, rawList }
}

function syncSpecialMap(
  final: SpecialMap,
  resolved: Array<{ id: string; name: string }>,
  after: Set<string>,
  buildingId: string,
): void {
  for (const item of resolved) {
    if (!after.has(item.id) || final.has(item.id)) continue
    final.set(item.id, { name: item.name, buildingId })
  }
  for (const id of [...final.keys()]) if (!after.has(id)) final.delete(id)
}

function applySpecialAction(input: {
  person: PersonnelDto
  building: BuildingDto
  fields: Record<string, string>
  errors: string[]
}): { final: SpecialMap; change: AccessChange | null; touched: boolean } {
  const { person, building, fields, errors } = input
  const final = initialSpecials(person)
  const operation = specialOperation(fields, errors)
  if (!operation.touched || !operation.action) {
    return { final, change: null, touched: operation.touched }
  }
  const resolved = resolveSpecials(building, operation.rawList ?? '', errors)
  if (!resolved) return { final, change: null, touched: true }
  const before = new Set(final.keys())
  const listed = new Set(resolved.map((item) => item.id))
  const after = nextSpecialIds({
    before,
    listed,
    current: final,
    buildingId: building.id,
    action: operation.action,
  })
  const names = new Map<string, string>(
    [...final.entries()].map(([id, item]) => [id, item.name]),
  )
  for (const item of resolved) names.set(item.id, item.name)
  syncSpecialMap(final, resolved, after, building.id)
  return {
    final,
    change: diffChange('Accesos especiales', before, after, names),
    touched: true,
  }
}

function mediaTypeName(
  id: string,
  catalog: ImportCatalog,
  person: PersonnelDto,
): string {
  return (
    catalog.mediaTypes.find((type) => type.id === id)?.name ??
    person.floorAccess.find((item) => item.mediaTypeId === id)?.mediaTypeName ??
    id
  )
}

function finalAccessEntries(input: {
  catalog: ImportCatalog
  finalFloors: Map<string, Set<string>>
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
  if (input.finalSpecials.size > 0) {
    const specialNames = [...input.finalSpecials.values()]
      .map((item) => item.name)
      .sort()
      .join(', ')
    parts.push(`Especiales: ${specialNames}`)
  }
  return [
    {
      label: 'Accesos resultantes',
      value: parts.length > 0 ? parts.join(' | ') : 'Sin accesos',
    },
  ]
}

function payloadFor(
  floors: Map<string, Set<string>>,
  specials: SpecialMap,
  touched: boolean,
): PersonAccessPayload | null {
  if (!touched) return null
  const floorAccess = [...floors.entries()]
    .filter(([, ids]) => ids.size > 0)
    .map(([mediaTypeId, ids]) => ({ mediaTypeId, floorIds: [...ids] }))
  return { floorAccess, specialAccessIds: [...specials.keys()] }
}

export function buildModificationAccess(
  input: AccessContext & { fields: Record<string, string> },
): ModificationAccessResult {
  const errors: string[] = []
  const floors = computeFloors({ ...input, errors })
  const specials = applySpecialAction({
    person: input.person,
    building: input.building,
    fields: input.fields,
    errors,
  })
  const accessChanges = [...floors.changes]
  if (specials.change) accessChanges.push(specials.change)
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

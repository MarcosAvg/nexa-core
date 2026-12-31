import type { BuildingDto } from '../../structure/buildings.js'
import { normalizeLookup, resolveListByName } from './resolve.js'
import type { AccessChange } from './access-types.js'

export type AccessAction = 'reemplazar' | 'agregar' | 'quitar'

export function unknownMessage(
  kind: string,
  building: BuildingDto,
  unknown: string[],
): string {
  return `${kind} no encontrados en ${building.name}: ${unknown.join(', ')}`
}

export function parseAction(
  raw: string,
  label: string,
): { action: AccessAction | null; error: string | null } {
  const normalized = normalizeLookup(raw)
  if (normalized === 'reemplazar') return { action: 'reemplazar', error: null }
  if (normalized === 'agregar') return { action: 'agregar', error: null }
  if (normalized === 'quitar') return { action: 'quitar', error: null }
  return {
    action: null,
    error: `Acción desconocida "${raw.trim()}" para ${label}`,
  }
}

export function namesFor(
  ids: Set<string>,
  names: Map<string, string>,
): string[] {
  return [...ids].map((id) => names.get(id) ?? id)
}

export function diffChange(
  label: string,
  before: Set<string>,
  after: Set<string>,
  names: Map<string, string>,
): AccessChange | null {
  const added = [...after].filter((id) => !before.has(id))
  const removed = [...before].filter((id) => !after.has(id))
  if (added.length === 0 && removed.length === 0) return null
  return {
    label,
    added: namesFor(new Set(added), names),
    removed: namesFor(new Set(removed), names),
  }
}

export function resolveFloors(
  building: BuildingDto,
  raw: string,
  errors: string[],
): string[] | null {
  const resolved = resolveListByName(building.floors, raw)
  if (resolved.unknown.length > 0) {
    errors.push(unknownMessage('Pisos', building, resolved.unknown))
    return null
  }
  return resolved.items.map((floor) => floor.id)
}

export function resolveSpecials(
  building: BuildingDto,
  raw: string,
  errors: string[],
): Array<{ id: string; name: string }> | null {
  const resolved = resolveListByName(building.specialAccesses, raw)
  if (resolved.unknown.length > 0) {
    errors.push(
      unknownMessage('Accesos especiales', building, resolved.unknown),
    )
    return null
  }
  return resolved.items.map((item) => ({ id: item.id, name: item.name }))
}

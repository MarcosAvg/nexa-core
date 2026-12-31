import type { BuildingDto } from '../../structure/buildings.js'
import { normalizeLookup, resolveListByName } from './resolve.js'
import type { AccessChange } from './access-types.js'

export type AccessAction = 'reemplazar' | 'agregar' | 'quitar'

function unknownMessage(
  kind: string,
  building: BuildingDto,
  unknown: string[],
): string {
  return `${kind} no encontrados en ${building.name}: ${unknown.join(', ')}`
}

function parseAction(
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

type AllowedScope = { ids: string[]; label: string }

function notCoveredMessage(
  kind: string,
  building: BuildingDto,
  scope: AllowedScope,
  names: string[],
): string {
  return `${kind} no cubiertos por ${scope.label} en ${building.name}: ${names.join(', ')}`
}

export function resolveFloors(
  building: BuildingDto,
  raw: string,
  errors: string[],
  scope?: AllowedScope,
): string[] | null {
  const resolved = resolveListByName(building.floors, raw)
  if (resolved.unknown.length > 0) {
    errors.push(unknownMessage('Pisos', building, resolved.unknown))
    return null
  }
  const ids = resolved.items.map((floor) => floor.id)
  if (scope) {
    const allowed = new Set(scope.ids)
    const denied = resolved.items
      .filter((floor) => !allowed.has(floor.id))
      .map((floor) => floor.name)
    if (denied.length > 0) {
      errors.push(notCoveredMessage('Pisos', building, scope, denied))
      return null
    }
  }
  return ids
}

export function resolveSpecials(
  building: BuildingDto,
  raw: string,
  errors: string[],
  scope?: AllowedScope,
): Array<{ id: string; name: string }> | null {
  const resolved = resolveListByName(building.specialAccesses, raw)
  if (resolved.unknown.length > 0) {
    errors.push(
      unknownMessage('Accesos especiales', building, resolved.unknown),
    )
    return null
  }
  if (scope) {
    const allowed = new Set(scope.ids)
    const denied = resolved.items
      .filter((item) => !allowed.has(item.id))
      .map((item) => item.name)
    if (denied.length > 0) {
      errors.push(
        notCoveredMessage('Accesos especiales', building, scope, denied),
      )
      return null
    }
  }
  return resolved.items.map((item) => ({ id: item.id, name: item.name }))
}

export function nextSet(
  before: Set<string>,
  listed: string[],
  action: AccessAction,
): Set<string> {
  if (action === 'reemplazar') return new Set(listed)
  if (action === 'agregar') return new Set([...before, ...listed])
  return new Set([...before].filter((id) => !listed.includes(id)))
}

export function accessOperation(input: {
  rawAction: string
  rawList: string
  label: string
  itemLabel: string
  errors: string[]
}): { touched: boolean; action?: AccessAction; rawList?: string } {
  const { rawAction, rawList, label, itemLabel, errors } = input
  if (!rawAction.trim() && !rawList.trim()) return { touched: false }
  if (!rawAction.trim()) {
    errors.push(`Indica la acción para ${label}`)
    return { touched: true }
  }
  const parsed = parseAction(rawAction, label)
  if (!parsed.action) {
    errors.push(parsed.error ?? `Acción inválida para ${label}`)
    return { touched: true }
  }
  if (parsed.action !== 'reemplazar' && !rawList.trim()) {
    errors.push(`Indica ${itemLabel} para ${label}`)
    return { touched: true }
  }
  return { touched: true, action: parsed.action, rawList }
}

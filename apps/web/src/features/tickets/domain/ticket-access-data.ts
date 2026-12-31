import type { PersonAccessOptions } from '@/features/personnel'
import type { TicketDataEntry } from './ticket-data-types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function idString(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return null
}

function isRecordOrString(value: unknown): value is string {
  return typeof value === 'string'
}

function nameMap(
  options: PersonAccessOptions | undefined,
  kind: 'floors' | 'specialAccesses',
) {
  const names = new Map<string, string>()
  for (const building of options?.buildings ?? []) {
    for (const item of building[kind]) {
      names.set(item.id, `${building.name} · ${item.name}`)
    }
  }
  return names
}

function groupedAccessText(
  groups: unknown,
  options: {
    idKey: string
    names: Map<string, string>
    typeNames: Map<string, string>
    missing: string
    empty: string
  },
) {
  if (!Array.isArray(groups)) return []
  return groups.filter(isRecord).map((group) => {
    const mediaTypeId = idString(group.mediaTypeId) ?? ''
    const typeName = options.typeNames.get(mediaTypeId) ?? 'Tipo no disponible'
    const rawIds = group[options.idKey]
    const ids = Array.isArray(rawIds) ? rawIds.filter(isRecordOrString) : []
    const labels = ids
      .map((id: string) => options.names.get(id) ?? options.missing)
      .join(', ')
    return `${typeName}: ${labels || options.empty}`
  })
}

export function accessEntries(
  access: unknown,
  options?: PersonAccessOptions,
): TicketDataEntry[] {
  if (!isRecord(access)) return []
  const typeNames = new Map(
    (options?.mediaTypes ?? []).map((type) => [type.id, type.name]),
  )
  const entries: TicketDataEntry[] = []
  const floorDescriptions = groupedAccessText(access.floorAccess, {
    idKey: 'floorIds',
    names: nameMap(options, 'floors'),
    typeNames,
    missing: 'Piso no disponible',
    empty: 'Sin pisos',
  })
  if (floorDescriptions.length > 0) {
    entries.push({
      label: 'Pisos por tipo de medio',
      value: floorDescriptions.join(' · '),
    })
  }
  const specialDescriptions = groupedAccessText(access.specialAccess, {
    idKey: 'specialAccessIds',
    names: nameMap(options, 'specialAccesses'),
    typeNames,
    missing: 'Acceso no disponible',
    empty: 'Sin accesos',
  })
  if (specialDescriptions.length > 0) {
    entries.push({
      label: 'Accesos especiales por tipo de medio',
      value: specialDescriptions.join(' · '),
    })
  }
  return entries
}

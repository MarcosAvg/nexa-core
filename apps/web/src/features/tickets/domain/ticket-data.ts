import type { PersonAccessOptions } from '@/features/personnel'
import type {
  LocationNode,
  OrganizationalUnit,
  Schedule,
} from '@/features/structure'

export type TicketDataEntry = {
  label: string
  value: string
  link?: { kind: 'person' | 'media'; id: string }
}

type AccountOption = { id: string; fullName: string; email: string }
type MediaOption = {
  id: string
  identifier: string | null
  mediaTypeName: string
}
type MediaTypeOption = { id: string; name: string }

export type TicketDataLabels = {
  units?: OrganizationalUnit[]
  nodes?: LocationNode[]
  schedules?: Schedule[]
  accounts?: AccountOption[]
  media?: MediaOption[]
  mediaTypes?: MediaTypeOption[]
  access?: PersonAccessOptions
}

const REQUEST_LABELS: Record<string, string> = {
  firstName: 'Nombres',
  lastName: 'Apellidos',
  employeeNumber: 'Número de empleado',
  email: 'Correo electrónico',
  organizationalUnitId: 'Unidad organizacional',
  areaTeam: 'Área o equipo',
  position: 'Puesto o función',
  buildingId: 'Edificio base',
  baseFloorId: 'Piso base',
  scheduleStartTime: 'Hora de entrada',
  scheduleEndTime: 'Hora de salida',
  scheduleId: 'Horario',
  userId: 'Cuenta vinculada',
  oldMediaId: 'Medio anterior',
  replacementMediaId: 'Medio de reemplazo',
  oldMediaAction: 'Destino del medio anterior',
  mediaAction: 'Destino de los medios',
  mediaTypeId: 'Tipo de medio',
}

const MEDIA_ACTION_LABELS: Record<string, string> = {
  return: 'Devolver a disponibles',
  retire: 'Dar de baja definitiva',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function displayValue(value: unknown): string {
  if (typeof value === 'string') {
    return MEDIA_ACTION_LABELS[value] ?? value
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (Array.isArray(value)) {
    return value.map(displayValue).join(', ')
  }
  if (isRecord(value)) {
    return `${Object.keys(value).length} campo(s)`
  }
  return ''
}

function idString(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return null
}

function namedValue(
  items: Array<{ id: string; name: string }> | undefined,
  id: string | null,
): string | null {
  if (!id) return null
  return items?.find((item) => item.id === id)?.name ?? null
}

function mediaLabel(
  media: MediaOption[] | undefined,
  id: string | null,
): string | null {
  if (!id) return null
  const item = media?.find((entry) => entry.id === id)
  if (!item) return null
  return `${item.identifier ?? 'Sin folio'} · ${item.mediaTypeName}`
}

function accountLabel(
  accounts: AccountOption[] | undefined,
  id: string | null,
): string | null {
  if (!id) return null
  return accounts?.find((item) => item.id === id)?.fullName ?? null
}

type FieldResolver = (
  labels: TicketDataLabels | undefined,
  id: string | null,
) => string | null

const FIELD_RESOLVERS: Record<string, FieldResolver> = {
  organizationalUnitId: (labels, id) => namedValue(labels?.units, id),
  buildingId: (labels, id) => namedValue(labels?.nodes, id),
  baseFloorId: (labels, id) => namedValue(labels?.nodes, id),
  scheduleId: (labels, id) => namedValue(labels?.schedules, id),
  userId: (labels, id) => accountLabel(labels?.accounts, id),
  oldMediaId: (labels, id) => mediaLabel(labels?.media, id),
  replacementMediaId: (labels, id) => mediaLabel(labels?.media, id),
  mediaTypeId: (labels, id) => namedValue(labels?.mediaTypes, id),
}

function resolvedFieldValue(
  key: string,
  value: unknown,
  labels: TicketDataLabels | undefined,
): string | null {
  const resolver = FIELD_RESOLVERS[key]
  if (!resolver) return null
  return resolver(labels, idString(value))
}

const RESOLVED_KEYS = new Set([
  'organizationalUnitId',
  'buildingId',
  'baseFloorId',
  'scheduleId',
  'userId',
  'oldMediaId',
  'replacementMediaId',
  'mediaTypeId',
])

function personnelEntries(
  data: Record<string, unknown>,
  labels?: TicketDataLabels,
): TicketDataEntry[] {
  const entries: TicketDataEntry[] = []
  for (const [key, label] of Object.entries(REQUEST_LABELS)) {
    if (!(key in data)) continue
    const value = RESOLVED_KEYS.has(key)
      ? (resolvedFieldValue(key, data[key], labels) ?? 'No disponible')
      : displayValue(data[key])
    entries.push({ label, value: value || 'Sin especificar' })
  }
  return entries
}

function floorNameMap(options: PersonAccessOptions | undefined) {
  const names = new Map<string, string>()
  for (const building of options?.buildings ?? []) {
    for (const floor of building.floors) {
      names.set(floor.id, `${building.name} · ${floor.name}`)
    }
  }
  return names
}

function specialNameMap(options: PersonAccessOptions | undefined) {
  const names = new Map<string, string>()
  for (const building of options?.buildings ?? []) {
    for (const special of building.specialAccesses) {
      names.set(special.id, `${building.name} · ${special.name}`)
    }
  }
  return names
}

function accessEntries(
  access: unknown,
  options?: PersonAccessOptions,
): TicketDataEntry[] {
  if (!isRecord(access)) return []
  const entries: TicketDataEntry[] = []
  const typeNames = new Map(
    (options?.mediaTypes ?? []).map((type) => [type.id, type.name]),
  )
  const floors = floorNameMap(options)
  const specials = specialNameMap(options)
  const floorAccess = Array.isArray(access.floorAccess)
    ? access.floorAccess
    : []
  if (floorAccess.length > 0) {
    const descriptions = floorAccess.filter(isRecord).map((group) => {
      const mediaTypeId = idString(group.mediaTypeId) ?? ''
      const typeName = typeNames.get(mediaTypeId) ?? 'Tipo no disponible'
      const floorIds = Array.isArray(group.floorIds)
        ? group.floorIds.filter(isRecordOrString)
        : []
      const labels = floorIds
        .map((id) => floors.get(id) ?? 'Piso no disponible')
        .join(', ')
      return `${typeName}: ${labels || 'Sin pisos'}`
    })
    entries.push({
      label: 'Pisos por tipo de medio',
      value: descriptions.join(' · '),
    })
  }
  const specialIds = Array.isArray(access.specialAccessIds)
    ? access.specialAccessIds.filter(isRecordOrString)
    : []
  if (specialIds.length > 0) {
    entries.push({
      label: 'Accesos especiales',
      value: specialIds
        .map((id) => specials.get(id) ?? 'Acceso no disponible')
        .join(', '),
    })
  }
  return entries
}

const isRecordOrString = (value: unknown): value is string =>
  typeof value === 'string'

export function requestDataEntries(
  type: string,
  data: Record<string, unknown>,
  labels?: TicketDataLabels,
): TicketDataEntry[] {
  const entries = personnelEntries(data, labels)
  if ((type === 'creation' || type === 'modification') && 'access' in data) {
    return [...entries, ...accessEntries(data.access, labels?.access)]
  }
  return entries
}

function mediaAssignmentEntries(
  data: Record<string, unknown>,
  labels?: TicketDataLabels,
): TicketDataEntry[] {
  if (!Array.isArray(data.mediaAssignments)) return []
  return data.mediaAssignments.filter(isRecord).flatMap((item) => {
    const id = idString(item.mediaId)
    if (!id) return []
    return [
      {
        label: 'Medio asignado',
        value: mediaLabel(labels?.media, id) ?? 'Ver medio',
        link: { kind: 'media', id },
      },
    ]
  })
}
function resolutionMediaEntries(
  data: Record<string, unknown>,
  labels?: TicketDataLabels,
): TicketDataEntry[] {
  const entries: TicketDataEntry[] = []
  const mediaFields = [
    ['oldMediaId', 'Medio anterior'],
    ['replacementMediaId', 'Medio de reemplazo'],
    ['mediaId', 'Medio'],
  ] as const
  for (const [key, label] of mediaFields) {
    const id = idString(data[key])
    if (!id) continue
    entries.push({
      label,
      value: mediaLabel(labels?.media, id) ?? 'Ver medio',
      link: { kind: 'media', id },
    })
  }
  entries.push(...mediaAssignmentEntries(data, labels))
  for (const key of ['oldMediaAction', 'mediaAction'] as const) {
    if (typeof data[key] === 'string') {
      entries.push({
        label: REQUEST_LABELS[key] ?? key,
        value: displayValue(data[key]),
      })
    }
  }
  return entries
}

function resolutionDetailEntries(
  data: Record<string, unknown>,
  labels?: TicketDataLabels,
): TicketDataEntry[] {
  const entries: TicketDataEntry[] = []
  if (isRecord(data.changes)) {
    entries.push(...personnelEntries(data.changes, labels))
  }
  if (isRecord(data.access)) {
    entries.push(...accessEntries(data.access, labels?.access))
  }
  if (typeof data.note === 'string' && data.note.trim()) {
    entries.push({ label: 'Nota de resolución', value: data.note })
  }
  return entries
}

export function resolutionDataEntries(
  data: Record<string, unknown>,
  labels?: TicketDataLabels,
): TicketDataEntry[] {
  const entries: TicketDataEntry[] = []
  if (typeof data.personId === 'string') {
    entries.push({
      label: 'Persona creada',
      value: 'Ver persona',
      link: { kind: 'person', id: data.personId },
    })
  }
  return [
    ...entries,
    ...resolutionMediaEntries(data, labels),
    ...resolutionDetailEntries(data, labels),
  ]
}

export type TicketDataEntry = {
  label: string
  value: string
  link?: { kind: 'person' | 'media'; id: string }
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

function personnelEntries(data: Record<string, unknown>): TicketDataEntry[] {
  const entries: TicketDataEntry[] = []
  for (const [key, label] of Object.entries(REQUEST_LABELS)) {
    if (!(key in data)) continue
    const value = displayValue(data[key])
    entries.push({ label, value: value || 'Sin especificar' })
  }
  return entries
}

function accessEntries(access: unknown): TicketDataEntry[] {
  if (!isRecord(access)) return []
  const entries: TicketDataEntry[] = []
  const floorAccess = Array.isArray(access.floorAccess)
    ? access.floorAccess
    : []
  if (floorAccess.length > 0) {
    const descriptions = floorAccess.filter(isRecord).map((group) => {
      const floors = Array.isArray(group.floorIds)
        ? group.floorIds.join(', ')
        : ''
      return `${String(group.mediaTypeId)}: ${floors}`
    })
    entries.push({
      label: 'Pisos por tipo de medio',
      value: descriptions.join(' · '),
    })
  }
  const specials = Array.isArray(access.specialAccessIds)
    ? access.specialAccessIds
    : []
  if (specials.length > 0) {
    entries.push({
      label: 'Accesos especiales',
      value: specials.join(', '),
    })
  }
  return entries
}

export function requestDataEntries(
  type: string,
  data: Record<string, unknown>,
): TicketDataEntry[] {
  if (type === 'modification' && 'access' in data) {
    return accessEntries(data.access)
  }
  if (type === 'creation' || type === 'modification') {
    return personnelEntries(data)
  }
  return personnelEntries(data)
}

function resolutionMediaEntries(
  data: Record<string, unknown>,
): TicketDataEntry[] {
  const entries: TicketDataEntry[] = []
  const mediaFields = [
    ['oldMediaId', 'Medio anterior'],
    ['replacementMediaId', 'Medio de reemplazo'],
    ['mediaId', 'Medio'],
  ] as const
  for (const [key, label] of mediaFields) {
    if (typeof data[key] === 'string') {
      entries.push({
        label,
        value: data[key],
        link: { kind: 'media', id: data[key] },
      })
    }
  }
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
): TicketDataEntry[] {
  const entries: TicketDataEntry[] = []
  if (isRecord(data.changes)) {
    entries.push({
      label: 'Cambios aplicados',
      value: `${Object.keys(data.changes).length} campo(s)`,
    })
  }
  if (isRecord(data.access)) {
    entries.push({ label: 'Accesos aplicados', value: 'Perfil actualizado' })
  }
  if (typeof data.note === 'string' && data.note.trim()) {
    entries.push({ label: 'Nota de resolución', value: data.note })
  }
  return entries
}

export function resolutionDataEntries(
  data: Record<string, unknown>,
): TicketDataEntry[] {
  const entries: TicketDataEntry[] = []
  if (typeof data.personId === 'string') {
    entries.push({
      label: 'Persona creada',
      value: data.personId,
      link: { kind: 'person', id: data.personId },
    })
  }
  return [
    ...entries,
    ...resolutionMediaEntries(data),
    ...resolutionDetailEntries(data),
  ]
}

import type { PersonnelFormValues } from '@/features/personnel'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'

export type RequestedChange = {
  key: string
  label: string
  requestedLabel: string
  apply: Partial<PersonnelFormValues>
}

type RequestContext = {
  requestData: Record<string, unknown>
  current: PersonnelFormValues
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  accounts: Array<{ id: string; fullName: string; email: string }>
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const DAY_LABELS = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

function asText(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function sameText(current: string, requested: string) {
  return current.trim() === requested.trim()
}

function floorInBuilding(
  nodes: LocationNode[],
  floorId: string,
  buildingId: string,
) {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const floor = byId.get(floorId)
  if (!floor || floor.semanticKind !== 'floor' || !floor.isActive) return false
  const seen = new Set<string>()
  let current = byId.get(floor.parentId ?? '')
  while (current && !seen.has(current.id)) {
    if (current.id === buildingId) return true
    seen.add(current.id)
    current = byId.get(current.parentId ?? '')
  }
  return false
}

function textChanges(context: RequestContext): RequestedChange[] {
  const { requestData, current } = context
  const fields = [
    { key: 'firstName', label: 'Nombres' },
    { key: 'lastName', label: 'Apellidos' },
    { key: 'employeeNumber', label: 'Número de empleado' },
    { key: 'areaTeam', label: 'Área o equipo' },
    { key: 'position', label: 'Puesto o función' },
  ] as const
  const changes: RequestedChange[] = []
  for (const field of fields) {
    const raw = requestData[field.key]
    const requested =
      field.key === 'employeeNumber' && raw === null ? '' : asText(raw)
    if (requested === null || sameText(current[field.key], requested)) continue
    changes.push({
      key: field.key,
      label: field.label,
      requestedLabel: requested || 'Sin especificar',
      apply: { [field.key]: requested },
    })
  }
  return changes
}

function unitChange(context: RequestContext): RequestedChange[] {
  const requestedId = asText(context.requestData.organizationalUnitId)
  if (!requestedId || requestedId === context.current.organizationalUnitId) {
    return []
  }
  const unit = context.units.find(
    (item) => item.id === requestedId && item.isActive,
  )
  if (!unit) return []
  return [
    {
      key: 'organizationalUnitId',
      label: 'Dependencia o unidad',
      requestedLabel: unit.name,
      apply: { organizationalUnitId: unit.id },
    },
  ]
}

function locationChange(context: RequestContext): RequestedChange[] {
  const buildingId = asText(context.requestData.buildingId)
  const floorId = asText(context.requestData.baseFloorId)
  if (!buildingId || !floorId) return []
  const building = context.nodes.find(
    (node) =>
      node.id === buildingId &&
      node.semanticKind === 'building' &&
      node.isActive,
  )
  const floor = context.nodes.find(
    (node) => node.id === floorId && node.semanticKind === 'floor',
  )
  if (
    !building ||
    !floor ||
    !floorInBuilding(context.nodes, floorId, buildingId)
  ) {
    return []
  }
  if (
    context.current.buildingId === buildingId &&
    context.current.baseFloorId === floorId
  ) {
    return []
  }
  return [
    {
      key: 'location',
      label: 'Ubicación base',
      requestedLabel: `${building.name} · ${floor.name}`,
      apply: { buildingId, baseFloorId: floorId },
    },
  ]
}

function timeChanges(context: RequestContext): RequestedChange[] {
  const { requestData, current } = context
  const changes: RequestedChange[] = []
  for (const key of ['scheduleStartTime', 'scheduleEndTime'] as const) {
    const requested = asText(requestData[key])
    if (!requested || !TIME_PATTERN.test(requested)) continue
    if (sameText(current[key], requested)) continue
    changes.push({
      key,
      label: key === 'scheduleStartTime' ? 'Hora de entrada' : 'Hora de salida',
      requestedLabel: requested,
      apply: { [key]: requested },
    })
  }
  return changes
}

function isValidDays(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 7 &&
    value.every((day) => Number.isInteger(day) && day >= 1 && day <= 7)
  )
}

function daysChange(context: RequestContext): RequestedChange[] {
  const days = context.requestData.scheduleDays
  if (!isValidDays(days)) return []
  const requestedDays = [...new Set(days)].sort((a, b) => a - b)
  const currentDays = [...context.current.scheduleDays].sort((a, b) => a - b)
  const sameDays =
    requestedDays.length === currentDays.length &&
    requestedDays.every((day, index) => day === currentDays[index])
  if (sameDays) return []
  return [
    {
      key: 'scheduleDays',
      label: 'Días laborables',
      requestedLabel: requestedDays.map((day) => DAY_LABELS[day]).join(', '),
      apply: { scheduleDays: requestedDays },
    },
  ]
}

function scheduleChanges(context: RequestContext): RequestedChange[] {
  return [...timeChanges(context), ...daysChange(context)]
}

function accountChange(context: RequestContext): RequestedChange[] {
  const raw = context.requestData.userId
  if (raw === undefined) return []
  let requestedId: string
  let requestedLabel: string
  if (raw === null || raw === '') {
    requestedId = ''
    requestedLabel = 'Sin cuenta'
  } else {
    const account = context.accounts.find((item) => item.id === raw)
    if (!account) return []
    requestedId = account.id
    requestedLabel = account.fullName
  }
  if (context.current.userId === requestedId) return []
  return [
    {
      key: 'userId',
      label: 'Cuenta vinculada',
      requestedLabel,
      apply: { userId: requestedId },
    },
  ]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function getRequestedChanges(input: RequestContext): RequestedChange[] {
  const nested = input.requestData.changes
  const context = isRecord(nested) ? { ...input, requestData: nested } : input
  return [
    ...textChanges(context),
    ...unitChange(context),
    ...locationChange(context),
    ...scheduleChanges(context),
    ...accountChange(context),
  ]
}

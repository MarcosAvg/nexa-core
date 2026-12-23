import type { PersonnelFormValues } from '@/features/personnel'
import type {
  LocationNode,
  OrganizationalUnit,
  Schedule,
} from '@/features/structure'

export type RequestedChange = {
  key: string
  label: string
  currentLabel: string
  requestedLabel: string
  apply: Partial<PersonnelFormValues>
}

type RequestContext = {
  requestData: Record<string, unknown>
  current: PersonnelFormValues
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  accounts: Array<{ id: string; fullName: string; email: string }>
  schedules: Schedule[]
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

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
    { key: 'email', label: 'Correo electrónico' },
    { key: 'areaTeam', label: 'Área o equipo' },
    { key: 'position', label: 'Puesto o función' },
  ] as const
  const changes: RequestedChange[] = []
  for (const field of fields) {
    const raw = requestData[field.key]
    const requested =
      (field.key === 'employeeNumber' || field.key === 'email') && raw === null
        ? ''
        : asText(raw)
    if (requested === null || sameText(current[field.key], requested)) continue
    changes.push({
      key: field.key,
      label: field.label,
      currentLabel: current[field.key] || 'Sin especificar',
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
  const currentUnit = context.units.find(
    (item) => item.id === context.current.organizationalUnitId,
  )
  return [
    {
      key: 'organizationalUnitId',
      label: 'Dependencia o unidad',
      currentLabel: currentUnit?.name ?? 'Sin unidad',
      requestedLabel: unit.name,
      apply: { organizationalUnitId: unit.id },
    },
  ]
}

function currentLocationLabel(context: RequestContext): string {
  const building = context.nodes.find(
    (node) => node.id === context.current.buildingId,
  )
  const floor = context.nodes.find(
    (node) => node.id === context.current.baseFloorId,
  )
  return `${building?.name ?? '—'} · ${floor?.name ?? '—'}`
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
      currentLabel: currentLocationLabel(context),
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
      currentLabel: current[key],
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

function sameDays(left: number[], right: number[]) {
  const normalizedLeft = [...new Set(left)].sort((a, b) => a - b)
  const normalizedRight = [...new Set(right)].sort((a, b) => a - b)
  return (
    normalizedLeft.length === normalizedRight.length &&
    normalizedLeft.every((day, index) => day === normalizedRight[index])
  )
}

function requestedSchedule(
  context: RequestContext,
  schedules: Schedule[],
): Schedule | undefined {
  const scheduleId = asText(context.requestData.scheduleId)
  if (scheduleId) {
    return schedules.find((schedule) => schedule.id === scheduleId)
  }
  const days = context.requestData.scheduleDays
  if (!isValidDays(days)) return undefined
  return schedules.find((schedule) => sameDays(schedule.days, days))
}

function scheduleChange(context: RequestContext): RequestedChange[] {
  const schedule = requestedSchedule(context, context.schedules)
  if (!schedule || schedule.id === context.current.scheduleId) return []
  const currentSchedule = context.schedules.find(
    (item) => item.id === context.current.scheduleId,
  )
  return [
    {
      key: 'scheduleId',
      label: 'Horario',
      currentLabel: currentSchedule?.name ?? 'Sin horario',
      requestedLabel: schedule.name,
      apply: { scheduleId: schedule.id },
    },
  ]
}

function scheduleChanges(context: RequestContext): RequestedChange[] {
  return [...timeChanges(context), ...scheduleChange(context)]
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
  const currentAccount = context.accounts.find(
    (item) => item.id === context.current.userId,
  )
  return [
    {
      key: 'userId',
      label: 'Cuenta vinculada',
      currentLabel: currentAccount?.fullName ?? 'Sin cuenta',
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

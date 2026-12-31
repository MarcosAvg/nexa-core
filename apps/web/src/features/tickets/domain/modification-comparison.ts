import {
  personnelInitialValues,
  type Personnel,
  type PersonnelFormValues,
} from '@/features/personnel'
import type {
  LocationNode,
  OrganizationalUnit,
  Schedule,
} from '@/features/structure'
import { getRequestedChanges } from './requested-changes'

export type AccountOption = { id: string; fullName: string; email: string }

export type ModificationComparisonOptions = {
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  accounts: AccountOption[]
  schedules: Schedule[]
}

export type ModificationComparisonRow = {
  key: keyof PersonnelFormValues
  label: string
  currentLabel: string
  proposedLabel: string
  changed: boolean
}

const FIELD_DEFS: Array<{ key: keyof PersonnelFormValues; label: string }> = [
  { key: 'firstName', label: 'Nombres' },
  { key: 'lastName', label: 'Apellidos' },
  { key: 'employeeNumber', label: 'Número de empleado' },
  { key: 'email', label: 'Correo electrónico' },
  { key: 'organizationalUnitId', label: 'Dependencia o unidad' },
  { key: 'areaTeam', label: 'Área o equipo' },
  { key: 'position', label: 'Puesto o función' },
  { key: 'buildingId', label: 'Edificio base' },
  { key: 'baseFloorId', label: 'Piso base' },
  { key: 'scheduleId', label: 'Horario' },
  { key: 'scheduleStartTime', label: 'Hora de entrada' },
  { key: 'scheduleEndTime', label: 'Hora de salida' },
  { key: 'userId', label: 'Cuenta vinculada' },
]

function namedValue(
  items: Array<{ id: string; name: string }>,
  id: string,
): string | null {
  if (!id) return null
  return items.find((item) => item.id === id)?.name ?? null
}

type LabelResolver = (
  id: string,
  options: ModificationComparisonOptions,
) => string | null

const LABEL_RESOLVERS: Partial<
  Record<keyof PersonnelFormValues, LabelResolver>
> = {
  organizationalUnitId: (id, options) => namedValue(options.units, id),
  buildingId: (id, options) => namedValue(options.nodes, id),
  baseFloorId: (id, options) => namedValue(options.nodes, id),
  scheduleId: (id, options) => namedValue(options.schedules, id),
  userId: (id, options) =>
    id
      ? (options.accounts.find((item) => item.id === id)?.fullName ?? null)
      : null,
}

function formatFieldValue(
  key: keyof PersonnelFormValues,
  value: string,
  options: ModificationComparisonOptions,
): string {
  const resolver = LABEL_RESOLVERS[key]
  if (resolver) return resolver(value, options) ?? '—'
  return value.trim() || '—'
}

export function proposedPersonnelValues(
  person: Personnel,
  requestData: Record<string, unknown>,
  options: ModificationComparisonOptions,
): PersonnelFormValues {
  const current = personnelInitialValues(person)
  const changes = getRequestedChanges({
    requestData,
    current,
    ...options,
  })
  return changes.reduce(
    (values, change) => ({ ...values, ...change.apply }),
    current,
  )
}

export function modificationComparison(
  person: Personnel,
  requestData: Record<string, unknown>,
  options: ModificationComparisonOptions,
): ModificationComparisonRow[] {
  const current = personnelInitialValues(person)
  const proposed = proposedPersonnelValues(person, requestData, options)
  return FIELD_DEFS.map((field) => {
    const currentLabel = formatFieldValue(
      field.key,
      current[field.key],
      options,
    )
    const proposedLabel = formatFieldValue(
      field.key,
      proposed[field.key],
      options,
    )
    return {
      key: field.key,
      label: field.label,
      currentLabel,
      proposedLabel,
      changed: currentLabel !== proposedLabel,
    }
  })
}

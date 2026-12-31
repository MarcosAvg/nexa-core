import { useWatch, type Control, type UseFormGetValues } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import {
  personAccessPayloadSchema,
  sameAccessPayload,
  type PersonAccessOptions,
  type PersonAccessPayload,
  type PersonnelFormValues,
} from '@/features/personnel'
import type {
  LocationNode,
  OrganizationalUnit,
  Schedule,
} from '@/features/structure'
import { getRequestedChanges } from '../domain/requested-changes'
import { requestDataEntries } from '../domain/ticket-data'

function formatAccess(
  payload: PersonAccessPayload,
  options?: PersonAccessOptions,
) {
  const text = requestDataEntries(
    'creation',
    { access: payload },
    { access: options },
  )
    .map((entry) => `${entry.label}: ${entry.value}`)
    .join(' · ')
  return text || 'Sin accesos'
}

function AdjustmentsList({
  changes,
  accessChanged,
  access,
  requestedAccess,
  accessOptions,
}: {
  changes: ReturnType<typeof getRequestedChanges>
  accessChanged: boolean
  access: PersonAccessPayload
  requestedAccess: PersonAccessPayload | null
  accessOptions?: PersonAccessOptions
}) {
  return (
    <ul className="flex flex-col gap-1">
      {changes.map((change) => (
        <li key={change.key} className="flex flex-wrap gap-x-2">
          <span className="font-medium">{change.label}:</span>
          <span className="opacity-80">{change.currentLabel}</span>
          <span aria-hidden="true">→</span>
          <span>Solicitado: {change.requestedLabel}</span>
        </li>
      ))}
      {accessChanged && requestedAccess ? (
        <li className="flex flex-wrap gap-x-2">
          <span className="font-medium">Accesos autorizados:</span>
          <span className="opacity-80">
            {formatAccess(access, accessOptions)}
          </span>
          <span aria-hidden="true">→</span>
          <span>
            Solicitado: {formatAccess(requestedAccess, accessOptions)}
          </span>
        </li>
      ) : null}
    </ul>
  )
}

function ResetButton({ onReset }: { onReset: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="[@media(pointer:coarse)]:min-h-11"
      onClick={onReset}
    >
      Restaurar solicitud
    </Button>
  )
}

export function TicketCreationAdjustments({
  requestData,
  control,
  getValues,
  units,
  nodes,
  accounts,
  schedules,
  access,
  accessOptions,
  onReset,
}: {
  requestData: Record<string, unknown>
  control: Control<PersonnelFormValues>
  getValues: UseFormGetValues<PersonnelFormValues>
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  accounts: Array<{ id: string; fullName: string; email: string }>
  schedules: Schedule[]
  access: PersonAccessPayload
  accessOptions?: PersonAccessOptions
  onReset: () => void
}) {
  useWatch({ control })
  const changes = getRequestedChanges({
    requestData,
    current: getValues(),
    units,
    nodes,
    accounts,
    schedules,
  })
  const requestedAccess = personAccessPayloadSchema.safeParse(
    requestData.access,
  )
  const accessChanged =
    requestedAccess.success && !sameAccessPayload(requestedAccess.data, access)
  if (changes.length === 0 && !accessChanged) return null
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-warning/30 bg-warning-soft p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">Datos ajustados respecto a la solicitud</p>
        <ResetButton onReset={onReset} />
      </div>
      <AdjustmentsList
        changes={changes}
        accessChanged={accessChanged}
        access={access}
        requestedAccess={requestedAccess.success ? requestedAccess.data : null}
        accessOptions={accessOptions}
      />
    </div>
  )
}

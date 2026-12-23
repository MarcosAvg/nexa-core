import type {
  Control,
  UseFormGetValues,
  UseFormSetValue,
} from 'react-hook-form'
import { useWatch } from 'react-hook-form'

import { FormSection } from '@/components/shared/form-section'
import { Button } from '@/components/ui/button'
import type { PersonnelFormValues } from '@/features/personnel'
import type {
  LocationNode,
  OrganizationalUnit,
  Schedule,
} from '@/features/structure'
import {
  getRequestedChanges,
  type RequestedChange,
} from '../domain/requested-changes'

const setOptions = { shouldDirty: true, shouldValidate: true }

function textOrEmpty(value: string | undefined) {
  return value ?? ''
}

function applyTextChange(
  change: RequestedChange,
  setValue: UseFormSetValue<PersonnelFormValues>,
) {
  switch (change.key) {
    case 'firstName':
      setValue('firstName', textOrEmpty(change.apply.firstName), setOptions)
      return true
    case 'lastName':
      setValue('lastName', textOrEmpty(change.apply.lastName), setOptions)
      return true
    case 'employeeNumber':
      setValue(
        'employeeNumber',
        textOrEmpty(change.apply.employeeNumber),
        setOptions,
      )
      return true
    case 'email':
      setValue('email', textOrEmpty(change.apply.email), setOptions)
      return true
    case 'areaTeam':
      setValue('areaTeam', textOrEmpty(change.apply.areaTeam), setOptions)
      return true
    case 'position':
      setValue('position', textOrEmpty(change.apply.position), setOptions)
      return true
    default:
      return false
  }
}

function applyOtherChange(
  change: RequestedChange,
  setValue: UseFormSetValue<PersonnelFormValues>,
) {
  switch (change.key) {
    case 'organizationalUnitId':
      setValue(
        'organizationalUnitId',
        textOrEmpty(change.apply.organizationalUnitId),
        setOptions,
      )
      break
    case 'location':
      setValue('buildingId', textOrEmpty(change.apply.buildingId), setOptions)
      setValue('baseFloorId', textOrEmpty(change.apply.baseFloorId), setOptions)
      break
    case 'scheduleStartTime':
      setValue(
        'scheduleStartTime',
        textOrEmpty(change.apply.scheduleStartTime),
        setOptions,
      )
      break
    case 'scheduleEndTime':
      setValue(
        'scheduleEndTime',
        textOrEmpty(change.apply.scheduleEndTime),
        setOptions,
      )
      break
    case 'scheduleId':
      setValue('scheduleId', textOrEmpty(change.apply.scheduleId), setOptions)
      break
    case 'userId':
      setValue('userId', textOrEmpty(change.apply.userId), setOptions)
      break
  }
}

function applyChange(
  change: RequestedChange,
  setValue: UseFormSetValue<PersonnelFormValues>,
) {
  if (applyTextChange(change, setValue)) return
  applyOtherChange(change, setValue)
}

function ChangeRow({
  change,
  onApply,
}: {
  change: RequestedChange
  onApply: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-warning/30 bg-warning/15 px-2.5 py-2 text-xs">
      <div className="flex min-w-0 flex-col">
        <span className="text-muted-foreground">{change.label}</span>
        <span className="opacity-80">Actual: {change.currentLabel}</span>
        <span>
          <span className="font-medium">Solicitado:</span>{' '}
          {change.requestedLabel}
        </span>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="[@media(pointer:coarse)]:min-h-11"
        onClick={onApply}
      >
        Aplicar
      </Button>
    </div>
  )
}

export function RequestedChangesPanel({
  requestData,
  control,
  getValues,
  setValue,
  units,
  nodes,
  accounts,
  schedules,
}: {
  requestData: Record<string, unknown>
  control: Control<PersonnelFormValues>
  getValues: UseFormGetValues<PersonnelFormValues>
  setValue: UseFormSetValue<PersonnelFormValues>
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  accounts: Array<{ id: string; fullName: string; email: string }>
  schedules: Schedule[]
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
  if (changes.length === 0) return null
  return (
    <FormSection title="Cambios solicitados" className="gap-2 p-3">
      <div className="flex flex-col gap-2">
        {changes.map((change) => (
          <ChangeRow
            key={change.key}
            change={change}
            onApply={() => applyChange(change, setValue)}
          />
        ))}
      </div>
    </FormSection>
  )
}

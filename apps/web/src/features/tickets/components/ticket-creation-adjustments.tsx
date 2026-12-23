import { useWatch, type Control, type UseFormGetValues } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import type { PersonnelFormValues } from '@/features/personnel'
import type {
  LocationNode,
  OrganizationalUnit,
  Schedule,
} from '@/features/structure'
import { getRequestedChanges } from '../domain/requested-changes'

export function TicketCreationAdjustments({
  requestData,
  control,
  getValues,
  units,
  nodes,
  accounts,
  schedules,
  onReset,
}: {
  requestData: Record<string, unknown>
  control: Control<PersonnelFormValues>
  getValues: UseFormGetValues<PersonnelFormValues>
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  accounts: Array<{ id: string; fullName: string; email: string }>
  schedules: Schedule[]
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
  if (changes.length === 0) return null
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-warning/30 bg-warning/15 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">Datos ajustados respecto a la solicitud</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="[@media(pointer:coarse)]:min-h-11"
          onClick={onReset}
        >
          Restaurar solicitud
        </Button>
      </div>
      <ul className="flex flex-col gap-1">
        {changes.map((change) => (
          <li key={change.key} className="flex flex-wrap gap-x-2">
            <span className="font-medium">{change.label}:</span>
            <span className="opacity-80">{change.currentLabel}</span>
            <span aria-hidden="true">→</span>
            <span>Solicitado: {change.requestedLabel}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

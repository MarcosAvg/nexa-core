import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ResolutionNoteField } from '@/components/shared/resolution-note-field'
import { Button } from '@/components/ui/button'
import {
  accessPayloadFromPerson,
  accessPayloadToSelections,
  accessSummary,
} from '../domain/person-access'
import type {
  PersonAccessOptions,
  PersonAccessPayload,
  Personnel,
} from '../schemas'
import { PersonAccessSelector } from './person-access-selector'

function summaryLabel(summary: { total: number; buildings: number }) {
  if (summary.total === 0) return 'Sin accesos seleccionados'
  const buildingText =
    summary.buildings === 1 ? '1 edificio' : `${summary.buildings} edificios`
  const locationText =
    summary.total === 1 ? '1 ubicación' : `${summary.total} ubicaciones`
  return `${locationText} en ${buildingText}`
}

function AccessFooter({
  summary,
  pending,
  submitLabel,
  pendingLabel,
  onCancel,
  onSave,
}: {
  summary: { total: number; buildings: number }
  pending: boolean
  submitLabel: string
  pendingLabel: string
  onCancel: () => void
  onSave: () => void
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 flex flex-col gap-2 rounded-b-xl border-t bg-card/95 p-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {summaryLabel(summary)}
      </p>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className="[@media(pointer:coarse)]:min-h-11"
          onClick={onCancel}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          className="[@media(pointer:coarse)]:min-h-11"
          disabled={pending}
          onClick={onSave}
        >
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
    </div>
  )
}

type PersonAccessFormProps = {
  options: PersonAccessOptions
  person: Personnel
  initial?: PersonAccessPayload
  pending: boolean
  error: unknown
  submitLabel?: string
  pendingLabel?: string
  note?: string
  onNoteChange?: (value: string) => void
  onCancel: () => void
  onSubmit: (input: PersonAccessPayload) => void
}

export function PersonAccessForm({
  options,
  person,
  initial,
  pending,
  error,
  submitLabel = 'Guardar accesos',
  pendingLabel = 'Guardando…',
  note,
  onNoteChange,
  onCancel,
  onSubmit,
}: PersonAccessFormProps) {
  const [value, setValue] = useState<PersonAccessPayload>(
    () => initial ?? accessPayloadFromPerson(person),
  )
  const { floors, specials } = accessPayloadToSelections(value)
  const summary = accessSummary(options, floors, specials)

  return (
    <div className="flex flex-col gap-2.5">
      <PersonAccessSelector
        options={options}
        baseBuildingId={person.buildingId}
        value={value}
        onChange={setValue}
      />
      {onNoteChange ? (
        <ResolutionNoteField value={note ?? ''} onChange={onNoteChange} />
      ) : null}
      {error ? <ErrorAlert error={error} /> : null}
      <AccessFooter
        summary={summary}
        pending={pending}
        submitLabel={submitLabel}
        pendingLabel={pendingLabel}
        onCancel={onCancel}
        onSave={() => onSubmit(value)}
      />
    </div>
  )
}

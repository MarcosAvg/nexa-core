import { useState, type ReactNode } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ModalFooter } from '@/components/shared/modal-footer'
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
    <ModalFooter className="sm:flex-row sm:items-center sm:justify-between">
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
    </ModalFooter>
  )
}

type PersonAccessFormProps = {
  options: PersonAccessOptions
  person: Personnel
  initial?: PersonAccessPayload
  value?: PersonAccessPayload
  onChange?: (value: PersonAccessPayload) => void
  pending: boolean
  error: unknown
  submitLabel?: string
  pendingLabel?: string
  note?: string
  onNoteChange?: (value: string) => void
  children?: ReactNode
  onCancel: () => void
  onSubmit: (input: PersonAccessPayload) => void
}

export function PersonAccessForm({
  options,
  person,
  initial,
  value: controlledValue,
  onChange,
  pending,
  error,
  submitLabel = 'Guardar accesos',
  pendingLabel = 'Guardando…',
  note,
  onNoteChange,
  children,
  onCancel,
  onSubmit,
}: PersonAccessFormProps) {
  const [internalValue, setInternalValue] = useState<PersonAccessPayload>(
    () => initial ?? accessPayloadFromPerson(person),
  )
  const value = controlledValue ?? internalValue
  const updateValue = (next: PersonAccessPayload) => {
    setInternalValue(next)
    onChange?.(next)
  }
  const { floors, specials } = accessPayloadToSelections(value)
  const summary = accessSummary(options, floors, specials)

  return (
    <div className="flex flex-col gap-2.5">
      <PersonAccessSelector
        options={options}
        baseBuildingId={person.buildingId}
        value={value}
        onChange={updateValue}
      />
      {children}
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

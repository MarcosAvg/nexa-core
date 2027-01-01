import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { FormActions } from '@/components/shared/form-actions'
import { Modal } from '@/components/shared/modal'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

import { createProvisionalEntry } from '../api/provisional-access-api'
import type { LookupPerson, ProvisionalOptions } from '../schemas'
import { PersonPicker } from './person-picker'

function EntrySelect({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <Select
        id={id}
        className="min-h-11"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </Select>
    </div>
  )
}

type FieldsProps = {
  options: ProvisionalOptions
  buildings: ProvisionalOptions['buildings']
  building: string
  setBuildingId: (value: string) => void
  person: LookupPerson | null
  setPerson: (value: LookupPerson | null) => void
  reason: string
  setReasonId: (value: string) => void
  comments: string
  setComments: (value: string) => void
}

function CreateEntryFields(props: FieldsProps) {
  return (
    <>
      {props.buildings.length === 0 ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          No hay edificios con medios de referencia configurados en tu alcance.
        </p>
      ) : null}
      <EntrySelect
        id="entry-building"
        label="Edificio"
        value={props.building}
        onChange={props.setBuildingId}
      >
        {props.buildings.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </EntrySelect>
      <div className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Persona</span>
        <PersonPicker value={props.person} onSelect={props.setPerson} />
      </div>
      <EntrySelect
        id="entry-reason"
        label="Motivo"
        value={props.reason}
        onChange={props.setReasonId}
      >
        {props.options.reasons.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </EntrySelect>
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="entry-comments" className="font-medium">
          Comentarios (opcional)
        </label>
        <Textarea
          id="entry-comments"
          maxLength={1000}
          value={props.comments}
          onChange={(event) => props.setComments(event.target.value)}
        />
      </div>
    </>
  )
}

function activeReferenceBuildings(options: ProvisionalOptions) {
  return options.buildings.filter(
    (b) => b.isActive && b.referenceMediaTypeIds.length > 0,
  )
}

function CreateEntryForm({
  options,
  onClose,
}: {
  options: ProvisionalOptions
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [person, setPerson] = useState<LookupPerson | null>(null)
  const [buildingId, setBuildingId] = useState('')
  const [reasonId, setReasonId] = useState('')
  const [comments, setComments] = useState('')
  const buildings = activeReferenceBuildings(options)
  const building = buildingId || buildings[0]?.id || ''
  const reason = reasonId || options.reasons[0]?.id || ''
  const mutation = useMutation({
    mutationFn: () =>
      createProvisionalEntry({
        personId: person?.id ?? '',
        buildingId: building,
        reasonId: reason,
        comments: comments.trim() || null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['provisional-access'] })
      toast.success('Registro de acceso provisional creado')
      onClose()
    },
  })
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        mutation.mutate()
      }}
    >
      <CreateEntryFields
        options={options}
        buildings={buildings}
        building={building}
        setBuildingId={setBuildingId}
        person={person}
        setPerson={setPerson}
        reason={reason}
        setReasonId={setReasonId}
        comments={comments}
        setComments={setComments}
      />
      <FormActions
        error={mutation.error}
        isPending={mutation.isPending}
        disabled={!person || !building || !reason}
        onCancel={onClose}
        submitLabel="Registrar"
      />
    </form>
  )
}

export function CreateEntryDialog({
  open,
  options,
  onClose,
}: {
  open: boolean
  options: ProvisionalOptions
  onClose: () => void
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar acceso provisional"
      description="Registra el ingreso de una persona sin su medio de acceso."
    >
      <CreateEntryForm options={options} onClose={onClose} />
    </Modal>
  )
}

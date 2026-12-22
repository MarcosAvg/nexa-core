import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ButtonGrid } from '@/components/shared/button-grid'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import type { Personnel } from '@/features/personnel'
import { mediaKeys } from '@/lib/query-keys'
import {
  assignMedia,
  fetchAvailableMediaOptions,
  type AvailableMediaOption,
} from '../api/media-api'

function AccessPreview({
  option,
  person,
}: {
  option: AvailableMediaOption
  person: Personnel
}) {
  const floors = person.floorAccess
    .filter((item) => item.mediaTypeId === option.mediaTypeId)
    .map((item) => `${item.buildingName} · ${item.floorName}`)
  const specials = person.specialAccesses
    .filter((item) => option.typeBuildingIds.includes(item.buildingId))
    .map((item) => item.name)
  const items = [...floors, ...specials]
  if (items.length === 0) {
    return (
      <p className="text-sm text-warning-foreground">
        Este medio no otorgará accesos con el perfil actual.
      </p>
    )
  }
  return (
    <p className="text-sm text-muted-foreground">
      Al entregarse habilitará: {items.join(', ')}.
    </p>
  )
}

function MediaSelect({
  items,
  value,
  onChange,
}: {
  items: AvailableMediaOption[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="assign-media" className="text-sm font-medium">
        Medio
      </label>
      <Select
        id="assign-media"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Selecciona un medio disponible</option>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </Select>
    </div>
  )
}

function AvailableMediaField({
  items,
  isLoading,
  error,
  value,
  personName,
  person,
  onChange,
}: {
  items: AvailableMediaOption[]
  isLoading: boolean
  error: unknown
  value: string
  personName: string
  person: Personnel
  onChange: (value: string) => void
}) {
  const selected = items.find((item) => item.id === value)
  return (
    <FormSection title="Medio disponible">
      <p className="text-sm text-muted-foreground">
        Se asignará a {personName}. La entrega se registra después con la
        responsiva.
      </p>
      {error ? <ErrorAlert error={error} /> : null}
      {!isLoading && items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay medios disponibles para asignar.
        </p>
      ) : (
        <MediaSelect items={items} value={value} onChange={onChange} />
      )}
      {selected ? <AccessPreview option={selected} person={person} /> : null}
    </FormSection>
  )
}

function AssignFooter({
  disabled,
  pending,
  onCancel,
  onConfirm,
}: {
  disabled: boolean
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <ButtonGrid columns={2} className="lg:justify-end">
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={onCancel}
      >
        Cancelar
      </Button>
      <Button
        type="button"
        className="min-h-11"
        disabled={disabled || pending}
        onClick={onConfirm}
      >
        {pending ? 'Asignando…' : 'Asignar'}
      </Button>
    </ButtonGrid>
  )
}

export function AssignToPersonDialog({
  personId,
  personName,
  person,
  onClose,
}: {
  personId: string
  personName: string
  person: Personnel
  onClose: () => void
}) {
  const open = true
  const queryClient = useQueryClient()
  const [mediaId, setMediaId] = useState('')
  const options = useQuery({
    queryKey: mediaKeys.availableOptions,
    queryFn: fetchAvailableMediaOptions,
    enabled: open,
  })
  const mutation = useMutation({
    mutationFn: () => assignMedia(mediaId, personId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success('Medio asignado')
      onClose()
    },
  })
  return (
    <Modal open={open} onClose={onClose} title="Asignar medio">
      <div className="flex flex-col gap-4">
        <AvailableMediaField
          items={options.data ?? []}
          isLoading={options.isLoading}
          error={options.error}
          value={mediaId}
          personName={personName}
          person={person}
          onChange={setMediaId}
        />
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        <AssignFooter
          disabled={!mediaId}
          pending={mutation.isPending}
          onCancel={onClose}
          onConfirm={() => mutation.mutate()}
        />
      </div>
    </Modal>
  )
}

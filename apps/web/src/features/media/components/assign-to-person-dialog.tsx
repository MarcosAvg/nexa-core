import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ButtonGrid } from '@/components/shared/button-grid'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { mediaKeys } from '@/lib/query-keys'
import {
  assignMedia,
  fetchAvailableMediaOptions,
  type AvailableMediaOption,
} from '../api/media-api'

function AvailableMediaField({
  items,
  isLoading,
  error,
  value,
  personName,
  onChange,
}: {
  items: AvailableMediaOption[]
  isLoading: boolean
  error: unknown
  value: string
  personName: string
  onChange: (value: string) => void
}) {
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
      )}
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
  open,
  personId,
  personName,
  onClose,
}: {
  open: boolean
  personId: string
  personName: string
  onClose: () => void
}) {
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

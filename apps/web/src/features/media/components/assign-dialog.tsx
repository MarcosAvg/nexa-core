import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ButtonGrid } from '@/components/shared/button-grid'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { fetchPersonnelOptions } from '@/features/personnel'
import { assignMedia } from '../api/media-api'

function useAssign(mediaId: string, personId: string, onClose: () => void) {
  const queryClient = useQueryClient()
  const peopleQuery = useQuery({
    queryKey: ['personnel', 'options'],
    queryFn: fetchPersonnelOptions,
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
  const activePeople = (peopleQuery.data ?? []).filter(
    (person) => person.administrativeStatus === 'active',
  )
  return { activePeople, error: peopleQuery.error, mutation }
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

export function AssignDialog({
  open,
  mediaId,
  onClose,
}: {
  open: boolean
  mediaId: string
  onClose: () => void
}) {
  const [personId, setPersonId] = useState('')
  const { activePeople, error, mutation } = useAssign(
    mediaId,
    personId,
    onClose,
  )
  return (
    <Modal open={open} onClose={onClose} title="Asignar medio">
      <div className="flex flex-col gap-4">
        <FormSection title="Asignación">
          <div className="flex flex-col gap-2">
            <label htmlFor="assign-person" className="text-sm font-medium">
              Persona
            </label>
            <Select
              id="assign-person"
              value={personId}
              onChange={(event) => setPersonId(event.target.value)}
            >
              <option value="">Selecciona una persona activa</option>
              {activePeople.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.fullName}
                </option>
              ))}
            </Select>
          </div>
        </FormSection>
        {error ? <ErrorAlert error={error} /> : null}
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        <AssignFooter
          disabled={!personId}
          pending={mutation.isPending}
          onCancel={onClose}
          onConfirm={() => mutation.mutate()}
        />
      </div>
    </Modal>
  )
}

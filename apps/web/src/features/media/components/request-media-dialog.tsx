import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import {
  TicketRequestNote,
  useConfirmAction,
  type ConfirmRequest,
} from '@/components/shared/use-confirm-action'
import { Textarea } from '@/components/ui/textarea'
import type { Personnel } from '@/features/personnel'
import { mediaKeys } from '@/lib/query-keys'
import { notifyTicketCreated } from '@/lib/ticket-notice'
import {
  fetchAssignableMediaTypes,
  requestMediaAssignment,
} from '../api/media-api'
import { mediaTypesWithAccess } from '../domain/request-media'
import type { MediaType } from '../schemas'
import { MediaTypeCards } from './media-dialog-parts'

function useRequestTypes() {
  return useQuery({
    queryKey: mediaKeys.types,
    queryFn: fetchAssignableMediaTypes,
  })
}

function RequestMediaFields({
  types,
  mediaTypeId,
  onTypeChange,
  description,
  onDescriptionChange,
  error,
  pending,
  onClose,
}: {
  types: MediaType[]
  mediaTypeId: string
  onTypeChange: (value: string) => void
  description: string
  onDescriptionChange: (value: string) => void
  error: unknown
  pending: boolean
  onClose: () => void
}) {
  return (
    <>
      {types.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay tipos de medio disponibles con accesos autorizados para la
          persona.
        </p>
      ) : (
        <MediaTypeCards
          types={types}
          value={mediaTypeId}
          onChange={onTypeChange}
        />
      )}
      <FormSection title="Motivo o descripción (opcional)">
        <Textarea
          id="assignment-request-description"
          maxLength={2000}
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
        />
      </FormSection>
      <p className="text-xs text-muted-foreground">
        Quien gestione medios elegirá un medio disponible o creará uno nuevo
        para asignarlo a la persona.
      </p>
      <FormActions
        error={error}
        isPending={pending}
        disabled={!mediaTypeId}
        submitLabel="Crear solicitud"
        pendingLabel="Enviando…"
        onCancel={onClose}
      />
    </>
  )
}

function requestAssignmentRequest(
  typeName: string,
  person: Personnel,
  onConfirm: () => void,
): ConfirmRequest {
  return {
    title: 'Solicitar asignación de medio',
    message: `Se solicitará asignar un medio de tipo ${typeName} a ${person.firstName} ${person.lastName}.`,
    confirmLabel: 'Crear tiquet',
    tone: 'default',
    details: (
      <TicketRequestNote>
        Se creará un tiquet de asignación de medio. La asignación se aplicará
        cuando una persona autorizada lo atienda.
      </TicketRequestNote>
    ),
    onConfirm,
  }
}

function RequestMediaForm({
  person,
  onClose,
}: {
  person: Personnel
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const typesQuery = useRequestTypes()
  const [mediaTypeId, setMediaTypeId] = useState('')
  const [description, setDescription] = useState('')
  const confirm = useConfirmAction()
  const mutation = useMutation({
    mutationFn: () =>
      requestMediaAssignment(person.id, { mediaTypeId, description }),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
      notifyTicketCreated('Tiquet de asignación creado', created.duplicates)
      onClose()
    },
  })
  const types = mediaTypesWithAccess(person, typesQuery.data ?? [])
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!mediaTypeId) return
    const typeName =
      types.find((type) => type.id === mediaTypeId)?.name ??
      'medio seleccionado'
    confirm.ask(
      requestAssignmentRequest(typeName, person, () => mutation.mutate()),
    )
  }
  if (typesQuery.error) return <ErrorAlert error={typesQuery.error} />
  if (typesQuery.isLoading) {
    return <p className="text-sm text-muted-foreground">Cargando tipos…</p>
  }
  return (
    <>
      <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
        <RequestMediaFields
          types={types}
          mediaTypeId={mediaTypeId}
          onTypeChange={setMediaTypeId}
          description={description}
          onDescriptionChange={setDescription}
          error={mutation.error}
          pending={mutation.isPending}
          onClose={onClose}
        />
      </form>
      {confirm.dialog}
    </>
  )
}

export function RequestMediaDialog({
  person,
  onClose,
}: {
  person: Personnel
  onClose: () => void
}) {
  const personName = `${person.firstName} ${person.lastName}`
  return (
    <Modal
      open
      onClose={onClose}
      title="Solicitar medio"
      description={`Solicita un medio de acceso para ${personName}.`}
      className="max-w-xl"
      fullScreenOnMobile
    >
      <RequestMediaForm person={person} onClose={onClose} />
    </Modal>
  )
}

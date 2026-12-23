import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { useState } from 'react'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import {
  TicketRequestNote,
  useConfirmAction,
  type ConfirmRequest,
} from '@/components/shared/use-confirm-action'
import { Textarea } from '@/components/ui/textarea'
import { notifyTicketCreated } from '@/lib/ticket-notice'
import { reportMediaFailure } from '../api/media-api'

function failureRequest(
  mediaLabel: string,
  onConfirm: () => void,
): ConfirmRequest {
  return {
    title: 'Enviar reporte de falla',
    message: `Se creará un tiquet de reporte de falla para ${mediaLabel}.`,
    confirmLabel: 'Crear tiquet',
    tone: 'default',
    details: (
      <TicketRequestNote>
        El reporte quedará pendiente hasta que una persona autorizada lo
        atienda.
      </TicketRequestNote>
    ),
    onConfirm,
  }
}

function FailureDescription({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <FormSection title="Descripción">
      <label
        htmlFor="media-failure-description"
        className="text-sm font-medium"
      >
        ¿Qué falla presenta el medio?
      </label>
      <Textarea
        id="media-failure-description"
        maxLength={4000}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FormSection>
  )
}

export function FailureReportDialog({
  mediaId,
  mediaLabel,
  onClose,
}: {
  mediaId: string
  mediaLabel: string
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [description, setDescription] = useState('')
  const confirm = useConfirmAction()
  const mutation = useMutation({
    mutationFn: () => reportMediaFailure(mediaId, description),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
      notifyTicketCreated(
        'Tiquet de reporte de falla creado',
        created.duplicates,
      )
      onClose()
    },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    confirm.ask(failureRequest(mediaLabel, () => mutation.mutate()))
  }
  return (
    <>
      <Modal
        open
        onClose={onClose}
        title="Reportar falla"
        description={mediaLabel}
      >
        <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
          <FailureDescription value={description} onChange={setDescription} />
          <FormActions
            error={mutation.error}
            isPending={mutation.isPending}
            submitLabel="Enviar reporte"
            onCancel={onClose}
          />
        </form>
      </Modal>
      {confirm.dialog}
    </>
  )
}

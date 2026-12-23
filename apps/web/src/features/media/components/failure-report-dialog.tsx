import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { useState } from 'react'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Textarea } from '@/components/ui/textarea'
import { notifyTicketCreated } from '@/lib/ticket-notice'
import { reportMediaFailure } from '../api/media-api'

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
    mutation.mutate()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Reportar falla"
      description={mediaLabel}
    >
      <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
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
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </FormSection>
        <FormActions
          error={mutation.error}
          isPending={mutation.isPending}
          submitLabel="Enviar reporte"
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}

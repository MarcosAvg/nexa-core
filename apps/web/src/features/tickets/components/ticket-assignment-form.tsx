import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { resolveTicket, type ResolveTicketPayload } from '../api/tickets-api'
import type { TicketDetail } from '../schemas'
import {
  AssignmentHeader,
  AssignmentNoteField,
  ExistingMediaField,
  ModeButton,
  NewMediaField,
  type AssignmentFormValues,
  type AssignmentMedia,
  type AssignmentMediaType,
} from './ticket-assignment-parts'

const uuid = z.string().uuid()

function assignmentSchema(requiresIdentifier: boolean) {
  return z
    .object({
      mode: z.enum(['existing', 'new']),
      mediaId: z.string(),
      identifier: z.string().trim().max(200),
      note: z.string().trim().max(1000),
    })
    .superRefine((values, ctx) => {
      if (
        values.mode === 'existing' &&
        !uuid.safeParse(values.mediaId).success
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['mediaId'],
          message: 'Selecciona un medio disponible',
        })
      }
      if (values.mode === 'new' && requiresIdentifier && !values.identifier) {
        ctx.addIssue({
          code: 'custom',
          path: ['identifier'],
          message: 'Ingresa el folio o identificador',
        })
      }
    })
}

function useAssignmentMutation(ticketId: string, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: ResolveTicketPayload) =>
      resolveTicket(ticketId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['personnel'] }),
        queryClient.invalidateQueries({ queryKey: ['media'] }),
        queryClient.invalidateQueries({ queryKey: ['documents'] }),
      ])
      toast.success('Tiquet resuelto')
      onClose()
    },
  })
}

function useAssignmentForm(
  ticket: TicketDetail,
  mediaType: AssignmentMediaType,
  availableMedia: AssignmentMedia[],
  onClose: () => void,
) {
  const schema = useMemo(
    () => assignmentSchema(mediaType.requiresIdentifier),
    [mediaType.requiresIdentifier],
  )
  const mutation = useAssignmentMutation(ticket.id, onClose)
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<AssignmentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      mode: availableMedia.length > 0 ? 'existing' : 'new',
      mediaId: '',
      identifier: '',
      note: '',
    },
  })
  const mode = useWatch({ control, name: 'mode' })
  const setMode = (next: 'existing' | 'new') => {
    setValue('mode', next, { shouldValidate: true })
  }
  const submit = handleSubmit((values) => {
    const payload: ResolveTicketPayload = {
      note: values.note.trim() || undefined,
    }
    if (values.mode === 'existing') payload.mediaId = values.mediaId
    else payload.newMediaIdentifier = values.identifier.trim()
    mutation.mutate(payload)
  })
  return { mode, setMode, register, errors, mutation, submit, onClose }
}

function AssignmentFormBody({
  ticket,
  mediaType,
  availableMedia,
  form,
}: {
  ticket: TicketDetail
  mediaType: AssignmentMediaType
  availableMedia: AssignmentMedia[]
  form: ReturnType<typeof useAssignmentForm>
}) {
  return (
    <>
      <AssignmentHeader ticket={ticket} mediaType={mediaType} />
      <FormSection title="Medio a asignar" className="gap-3 p-3">
        <div className="grid grid-cols-2 gap-2">
          <ModeButton
            selected={form.mode === 'existing'}
            label="Medio disponible"
            onClick={() => form.setMode('existing')}
          />
          <ModeButton
            selected={form.mode === 'new'}
            label="Crear medio nuevo"
            onClick={() => form.setMode('new')}
          />
        </div>
        {form.mode === 'existing' ? (
          <ExistingMediaField
            register={form.register}
            media={availableMedia}
            error={form.errors.mediaId?.message}
          />
        ) : (
          <NewMediaField
            register={form.register}
            requiresIdentifier={mediaType.requiresIdentifier}
            error={form.errors.identifier?.message}
          />
        )}
      </FormSection>
      <FormSection title="Resolución" className="gap-3 p-3">
        <AssignmentNoteField register={form.register} />
      </FormSection>
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        submitLabel="Resolver"
        pendingLabel="Resolviendo…"
        onCancel={form.onClose}
      />
    </>
  )
}

export function AssignmentResolveForm({
  ticket,
  mediaType,
  availableMedia,
  onClose,
}: {
  ticket: TicketDetail
  mediaType: AssignmentMediaType
  availableMedia: AssignmentMedia[]
  onClose: () => void
}) {
  const form = useAssignmentForm(ticket, mediaType, availableMedia, onClose)
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={form.submit}>
      <AssignmentFormBody
        ticket={ticket}
        mediaType={mediaType}
        availableMedia={availableMedia}
        form={form}
      />
    </form>
  )
}

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useForm, type UseFormRegister } from 'react-hook-form'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormField } from '@/components/shared/form-field'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Select } from '@/components/ui/select'
import { ticketsKeys } from '@/lib/query-keys'
import {
  fetchTicketOptions,
  resolveTicket,
  type ResolveTicketPayload,
} from '../api/tickets-api'
import { defaultOutcome } from '../domain/ticket-rules'
import {
  resolveFormSchema,
  type ResolveFormValues,
  type TicketDetail,
} from '../schemas'
import { TicketModificationResolve } from './ticket-modification-resolve'
import { TicketReplacementResolve } from './ticket-replacement-resolve'

function MediaSelect({
  ticket,
  register,
  media,
  error,
}: {
  ticket: TicketDetail
  register: UseFormRegister<ResolveFormValues>
  media: Array<{
    id: string
    identifier: string | null
    mediaTypeName: string
  }>
  error?: string
}) {
  const isReplacement = ticket.type === 'replacement'
  const label = isReplacement ? 'Medio de reemplazo' : 'Reposición (opcional)'
  const fieldError = isReplacement ? error : undefined
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="ticket-resolve-media" className="text-sm font-medium">
        {label}
      </label>
      <Select id="ticket-resolve-media" {...register('replacementMediaId')}>
        <option value="">
          {isReplacement ? 'Selecciona un medio' : 'Sin reposición'}
        </option>
        {media.map((item) => (
          <option key={item.id} value={item.id}>
            {item.identifier ?? 'Sin folio'} · {item.mediaTypeName}
          </option>
        ))}
      </Select>
      {fieldError ? (
        <p className="text-xs text-destructive">{fieldError}</p>
      ) : null}
    </div>
  )
}

function TerminationField({
  register,
  error,
}: {
  register: UseFormRegister<ResolveFormValues>
  error?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor="ticket-resolve-media-action"
        className="text-sm font-medium"
      >
        Destino de los medios activos
      </label>
      <Select id="ticket-resolve-media-action" {...register('mediaAction')}>
        <option value="">Selecciona una opción</option>
        <option value="return">Devolver a disponibles</option>
        <option value="retire">Dar de baja definitiva</option>
      </Select>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}

function useSimpleResolve(ticket: TicketDetail, onClose: () => void) {
  const queryClient = useQueryClient()
  const schema = useMemo(() => resolveFormSchema(ticket.type), [ticket.type])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResolveFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      outcome: defaultOutcome(ticket.type),
      mediaAction:
        ticket.requestData.mediaAction === 'return' ||
        ticket.requestData.mediaAction === 'retire'
          ? ticket.requestData.mediaAction
          : '',
      replacementMediaId: '',
    },
  })
  const needsMedia = ['replacement', 'failure_report'].includes(ticket.type)
  const mediaQuery = useQuery({
    queryKey: ticketsKeys.options,
    queryFn: fetchTicketOptions,
    enabled: needsMedia,
  })
  const media = (mediaQuery.data?.media ?? []).filter(
    (item) => item.status !== 'retired',
  )
  const mutation = useMutation({
    mutationFn: (values: ResolveFormValues) => {
      const payload: ResolveTicketPayload = { outcome: values.outcome }
      if (values.mediaAction) payload.mediaAction = values.mediaAction
      if (values.replacementMediaId) {
        payload.replacementMediaId = values.replacementMediaId
      }
      return resolveTicket(ticket.id, payload)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
      toast.success('Tiquet resuelto')
      onClose()
    },
  })
  return {
    register,
    submit: handleSubmit((values) => mutation.mutate(values)),
    errors,
    media,
    loadError: mediaQuery.error,
    mutation,
    needsMedia,
  }
}

function SimpleResolveFields({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const form = useSimpleResolve(ticket, onClose)
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={form.submit}>
      {form.loadError ? <ErrorAlert error={form.loadError} /> : null}
      <FormSection title="Resolución">
        <FormField
          id="ticket-resolve-outcome"
          label="Resultado"
          error={form.errors.outcome?.message}
          {...form.register('outcome')}
        />
        {ticket.type === 'termination' ? (
          <TerminationField
            register={form.register}
            error={form.errors.mediaAction?.message}
          />
        ) : null}
        {form.needsMedia ? (
          <MediaSelect
            ticket={ticket}
            register={form.register}
            media={form.media}
            error={form.errors.replacementMediaId?.message}
          />
        ) : null}
      </FormSection>
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        submitLabel="Resolver"
        onCancel={onClose}
      />
    </form>
  )
}

export function TicketResolveDialog({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  return (
    <Modal open onClose={onClose} title="Resolver tiquet">
      {ticket.type === 'modification' ? (
        <TicketModificationResolve ticket={ticket} onClose={onClose} />
      ) : ticket.type === 'replacement' ? (
        <TicketReplacementResolve ticket={ticket} onClose={onClose} />
      ) : (
        <SimpleResolveFields ticket={ticket} onClose={onClose} />
      )}
    </Modal>
  )
}

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useForm, type UseFormRegister } from 'react-hook-form'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ticketsKeys } from '@/lib/query-keys'
import {
  fetchTicketMediaOptions,
  fetchTicketResolveContext,
  fetchTicketResolveMediaContext,
  resolveTicket,
  type ResolveTicketPayload,
} from '../api/tickets-api'
import { FAILURE_OUTCOMES } from '../domain/ticket-rules'
import {
  resolveFormSchema,
  type ResolveFormValues,
  type TicketDetail,
} from '../schemas'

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
  const isReplacement =
    ticket.type === 'replacement' || ticket.type === 'failure_report'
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

function useResolveQueries(ticket: TicketDetail) {
  const needsMedia = ticket.type === 'failure_report'
  const mediaContextQuery = useQuery({
    queryKey: ticketsKeys.resolveContext(ticket.id),
    queryFn: () => fetchTicketResolveMediaContext(ticket.id),
    enabled: needsMedia,
  })
  const mediaTypeId = mediaContextQuery.data?.targetMedia?.mediaTypeId ?? ''
  const mediaQuery = useQuery({
    queryKey: ticketsKeys.mediaOptions(ticket.id, mediaTypeId),
    queryFn: () => fetchTicketMediaOptions(ticket.id, mediaTypeId),
    enabled: needsMedia && Boolean(mediaTypeId),
  })
  const needsPerson = ['block', 'termination'].includes(ticket.type)
  const personQuery = useQuery({
    queryKey: ticketsKeys.resolveContext(ticket.id),
    queryFn: () => fetchTicketResolveContext(ticket.id),
    enabled: needsPerson,
  })
  return {
    mediaQuery,
    personQuery,
    needsMedia,
    needsPerson,
    media: mediaQuery.data?.items ?? [],
    person: personQuery.data ?? null,
    loadError: mediaQuery.error ?? mediaContextQuery.error ?? personQuery.error,
  }
}

function useSimpleResolve(ticket: TicketDetail, onClose: () => void) {
  const queryClient = useQueryClient()
  const schema = useMemo(() => resolveFormSchema(ticket.type), [ticket.type])
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ResolveFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      outcome: undefined,
      mediaAction:
        ticket.requestData.mediaAction === 'return' ||
        ticket.requestData.mediaAction === 'retire'
          ? ticket.requestData.mediaAction
          : '',
      replacementMediaId: '',
    },
  })
  const queries = useResolveQueries(ticket)
  const mutation = useMutation({
    mutationFn: (values: ResolveFormValues) => {
      const payload: ResolveTicketPayload = {}
      if (ticket.type === 'failure_report' && values.outcome) {
        payload.outcome = values.outcome
      }
      if (values.mediaAction) payload.mediaAction = values.mediaAction
      if (values.replacementMediaId) {
        payload.replacementMediaId = values.replacementMediaId
      }
      if (values.note?.trim()) payload.note = values.note.trim()
      return resolveTicket(ticket.id, payload)
    },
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
  return {
    register,
    watch,
    submit: handleSubmit((values) => mutation.mutate(values)),
    errors,
    ...queries,
    mutation,
  }
}

function PersonImpactSummary({
  ticket,
  person,
}: {
  ticket: TicketDetail
  person: NonNullable<ReturnType<typeof useSimpleResolve>['person']>
}) {
  return (
    <div className="rounded-lg border bg-muted/40 p-3 text-xs">
      <p className="font-medium">
        {person.firstName} {person.lastName}
      </p>
      <p className="text-muted-foreground">
        Medios activos: {person.media.length}
        {ticket.type === 'block'
          ? ' · La persona y sus medios activos pasarán a bloqueados.'
          : ' · Los medios activos se cerrarán según el destino seleccionado.'}
      </p>
    </div>
  )
}

function FailureOutcomeField({
  register,
  error,
}: {
  register: UseFormRegister<ResolveFormValues>
  error?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="ticket-resolve-outcome" className="text-sm font-medium">
        Resultado de la falla
      </label>
      <Select id="ticket-resolve-outcome" {...register('outcome')}>
        <option value="">Selecciona una opción</option>
        {FAILURE_OUTCOMES.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}

function SimpleResolveFieldsBody({
  ticket,
  form,
  showMedia,
}: {
  ticket: TicketDetail
  form: ReturnType<typeof useSimpleResolve>
  showMedia: boolean
}) {
  return (
    <>
      {ticket.type === 'failure_report' ? (
        <FailureOutcomeField
          register={form.register}
          error={form.errors.outcome?.message}
        />
      ) : null}
      {ticket.type === 'termination' ? (
        <TerminationField
          register={form.register}
          error={form.errors.mediaAction?.message}
        />
      ) : null}
      {showMedia ? (
        <MediaSelect
          ticket={ticket}
          register={form.register}
          media={form.media}
          error={form.errors.replacementMediaId?.message}
        />
      ) : null}
    </>
  )
}

export function SimpleResolveFields({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const form = useSimpleResolve(ticket, onClose)
  const isFailure = ticket.type === 'failure_report'
  const showMedia =
    form.needsMedia && (!isFailure || form.watch('outcome') === 'replaced')
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={form.submit}>
      {form.loadError ? <ErrorAlert error={form.loadError} /> : null}
      {form.needsPerson && form.person ? (
        <PersonImpactSummary ticket={ticket} person={form.person} />
      ) : null}
      <FormSection title="Resolución">
        <SimpleResolveFieldsBody
          ticket={ticket}
          form={form}
          showMedia={showMedia}
        />
        <div className="flex flex-col gap-2">
          <label
            htmlFor="ticket-resolution-note"
            className="text-sm font-medium"
          >
            Nota de resolución (opcional)
          </label>
          <Textarea
            id="ticket-resolution-note"
            maxLength={1000}
            {...form.register('note')}
          />
        </div>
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

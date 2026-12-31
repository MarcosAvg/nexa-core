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
  fetchTicketResolveContext,
  resolveTicket,
  type ResolveTicketPayload,
} from '../api/tickets-api'
import {
  resolveFormSchema,
  type ResolveFormValues,
  type TicketDetail,
} from '../schemas'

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
      mediaAction:
        ticket.requestData.mediaAction === 'return' ||
        ticket.requestData.mediaAction === 'retire'
          ? ticket.requestData.mediaAction
          : '',
      replacementMediaId: '',
    },
  })
  const needsPerson = ['block', 'termination'].includes(ticket.type)
  const personQuery = useQuery({
    queryKey: ticketsKeys.resolveContext(ticket.id),
    queryFn: () => fetchTicketResolveContext(ticket.id),
    enabled: needsPerson,
  })
  const mutation = useMutation({
    mutationFn: (values: ResolveFormValues) => {
      const payload: ResolveTicketPayload = {
        note: values.note?.trim() || undefined,
      }
      if (values.mediaAction) payload.mediaAction = values.mediaAction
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
    submit: handleSubmit((values) => mutation.mutate(values)),
    errors,
    needsPerson,
    person: personQuery.data ?? null,
    loadError: personQuery.error,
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
    <div className="rounded-lg border border-border bg-card p-3 text-xs shadow-xs">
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

export function SimpleResolveFields({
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
      {form.needsPerson && form.person ? (
        <PersonImpactSummary ticket={ticket} person={form.person} />
      ) : null}
      <FormSection title="Resolución">
        {ticket.type === 'termination' ? (
          <TerminationField
            register={form.register}
            error={form.errors.mediaAction?.message}
          />
        ) : null}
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

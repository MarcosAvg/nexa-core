import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, type UseFormRegister } from 'react-hook-form'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { mediaStatusLabels } from '@/features/media'
import { administrativeStatusLabels } from '@/features/personnel'
import { ticketsKeys } from '@/lib/query-keys'
import { createTicket, fetchTicketOptions } from '../api/tickets-api'
import { targetKindForType, type TicketType } from '../domain/ticket-rules'
import { ticketCreateFormSchema, type TicketCreateFormValues } from '../schemas'

type TargetTicketType = Exclude<TicketType, 'creation'>

function useTargetOptions(type: TargetTicketType) {
  const kind = targetKindForType(type)
  const options = useQuery({
    queryKey: ticketsKeys.options,
    queryFn: fetchTicketOptions,
  })
  return {
    kind,
    people: (options.data?.people ?? []).filter(
      (person) => person.administrativeStatus !== 'terminated',
    ),
    media: (options.data?.media ?? []).filter(
      (item) => item.status !== 'retired',
    ),
    error: options.error,
  }
}

function TicketTargetSelect({
  kind,
  register,
  error,
  people,
  media,
}: {
  kind: ReturnType<typeof targetKindForType>
  register: UseFormRegister<TicketCreateFormValues>
  error?: string
  people: Array<{ id: string; fullName: string; administrativeStatus: string }>
  media: Array<{
    id: string
    identifier: string | null
    mediaTypeName: string
    status: string
  }>
}) {
  if (kind === 'person') {
    return (
      <div className="flex flex-col gap-2">
        <label htmlFor="ticket-target-person" className="text-sm font-medium">
          Persona
        </label>
        <Select id="ticket-target-person" {...register('targetPersonId')}>
          <option value="">Selecciona una persona</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.fullName} ·{' '}
              {administrativeStatusLabels[person.administrativeStatus] ??
                person.administrativeStatus}
            </option>
          ))}
        </Select>
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="ticket-target-media" className="text-sm font-medium">
        Medio de acceso
      </label>
      <Select id="ticket-target-media" {...register('targetMediaId')}>
        <option value="">Selecciona un medio</option>
        {media.map((item) => (
          <option key={item.id} value={item.id}>
            {item.identifier ?? 'Sin folio'} · {item.mediaTypeName} ·{' '}
            {mediaStatusLabels[item.status] ?? item.status}
          </option>
        ))}
      </Select>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}

type TargetInitialValues = {
  mediaId?: string
  personId?: string
  oldMediaId?: string
}

function useTargetTicketForm(
  type: TargetTicketType,
  onClose: () => void,
  initial: TargetInitialValues,
) {
  const queryClient = useQueryClient()
  const options = useTargetOptions(type)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TicketCreateFormValues>({
    resolver: zodResolver(ticketCreateFormSchema),
    defaultValues: {
      type,
      targetPersonId: initial.personId ?? '',
      targetMediaId: initial.mediaId ?? '',
      description: '',
    },
  })
  const mutation = useMutation({
    mutationFn: (values: TicketCreateFormValues) =>
      createTicket({
        type: values.type,
        targetPersonId:
          options.kind === 'person' ? values.targetPersonId : null,
        targetMediaId: options.kind === 'media' ? values.targetMediaId : null,
        description: values.description || null,
        requestData: initial.oldMediaId
          ? { oldMediaId: initial.oldMediaId }
          : undefined,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
      toast.success('Tiquete creado')
      onClose()
    },
  })
  return {
    options,
    register,
    submit: handleSubmit((values) => mutation.mutate(values)),
    errors,
    mutation,
  }
}

export function TicketTargetForm({
  type,
  initialTargetMediaId,
  initialTargetPersonId,
  initialOldMediaId,
  onClose,
}: {
  type: TargetTicketType
  initialTargetMediaId?: string
  initialTargetPersonId?: string
  initialOldMediaId?: string
  onClose: () => void
}) {
  const form = useTargetTicketForm(type, onClose, {
    mediaId: initialTargetMediaId,
    personId: initialTargetPersonId,
    oldMediaId: initialOldMediaId,
  })
  const targetError =
    form.options.kind === 'person'
      ? form.errors.targetPersonId?.message
      : form.errors.targetMediaId?.message
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={form.submit}>
      {form.options.error ? <ErrorAlert error={form.options.error} /> : null}
      <FormSection title="Datos del tiquete">
        <TicketTargetSelect
          kind={form.options.kind}
          register={form.register}
          error={targetError}
          people={form.options.people}
          media={form.options.media}
        />
        <div className="flex flex-col gap-2">
          <label htmlFor="ticket-description" className="text-sm font-medium">
            Descripción (opcional)
          </label>
          <Textarea
            id="ticket-description"
            maxLength={4000}
            {...form.register('description')}
          />
        </div>
      </FormSection>
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        submitLabel="Crear tiquete"
        onCancel={onClose}
      />
    </form>
  )
}

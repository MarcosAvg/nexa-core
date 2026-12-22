import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, type UseFormRegister } from 'react-hook-form'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { fetchMediaOptions, mediaStatusLabels } from '@/features/media'
import {
  administrativeStatusLabels,
  fetchPersonnelOptions,
} from '@/features/personnel'
import { mediaKeys } from '@/lib/query-keys'
import { createTicket } from '../api/tickets-api'
import { targetKindForType, type TicketType } from '../domain/ticket-rules'
import { ticketCreateFormSchema, type TicketCreateFormValues } from '../schemas'

type TargetTicketType = Exclude<TicketType, 'creation'>

function useTargetOptions(type: TargetTicketType) {
  const kind = targetKindForType(type)
  const people = useQuery({
    queryKey: ['personnel', 'options'],
    queryFn: fetchPersonnelOptions,
    enabled: kind === 'person',
  })
  const media = useQuery({
    queryKey: mediaKeys.options,
    queryFn: fetchMediaOptions,
    enabled: kind === 'media',
  })
  return {
    kind,
    people: (people.data ?? []).filter(
      (person) => person.administrativeStatus !== 'terminated',
    ),
    media: (media.data ?? []).filter((item) => item.status !== 'retired'),
    error: people.error ?? media.error,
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

function useTargetTicketForm(type: TargetTicketType, onClose: () => void) {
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
      targetPersonId: '',
      targetMediaId: '',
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
  onClose,
}: {
  type: TargetTicketType
  onClose: () => void
}) {
  const form = useTargetTicketForm(type, onClose)
  const targetError =
    form.options.kind === 'person'
      ? form.errors.targetPersonId?.message
      : form.errors.targetMediaId?.message
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={form.submit}>
      {form.options.error ? <ErrorAlert error={form.options.error} /> : null}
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
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        submitLabel="Crear tiquete"
        onCancel={onClose}
      />
    </form>
  )
}

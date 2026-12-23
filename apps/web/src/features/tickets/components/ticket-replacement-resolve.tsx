import { zodResolver } from '@hookform/resolvers/zod'
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch,
} from 'react-hook-form'
import { useMemo, useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormField } from '@/components/shared/form-field'
import { FormSection } from '@/components/shared/form-section'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { defaultOutcome } from '../domain/ticket-rules'
import {
  resolveFormSchema,
  type ResolveFormValues,
  type TicketDetail,
} from '../schemas'
import {
  initialOldMediaId,
  replacementPayload,
  requestedString,
  useAvailableReplacement,
  useReplacementMutation,
  useReplacementOldMedia,
  type OldMediaOption,
} from './ticket-replacement-hooks'

function OutcomeField() {
  const {
    register,
    formState: { errors },
  } = useFormContext<ResolveFormValues>()
  return (
    <FormField
      id="ticket-resolve-outcome"
      label="Resultado"
      error={errors.outcome?.message}
      {...register('outcome')}
    />
  )
}

function OldMediaField({
  ticket,
  options,
  onChangeOld,
}: {
  ticket: TicketDetail
  options: OldMediaOption[]
  onChangeOld: () => void
}) {
  const {
    register,
    formState: { errors },
  } = useFormContext<ResolveFormValues>()
  if (!ticket.targetPersonId) {
    const fixed = options[0]
    return fixed ? (
      <p className="text-sm">
        <span className="text-muted-foreground">Medio a reponer:</span>{' '}
        {fixed.identifier ?? 'Sin folio'} · {fixed.mediaTypeName}
      </p>
    ) : null
  }
  const field = register('oldMediaId', { onChange: onChangeOld })
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="ticket-replace-old-media" className="text-sm font-medium">
        Medio a reponer
      </label>
      <Select id="ticket-replace-old-media" {...field}>
        <option value="">Selecciona un medio</option>
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {item.identifier ?? 'Sin folio'} · {item.mediaTypeName}
          </option>
        ))}
      </Select>
      {errors.oldMediaId?.message ? (
        <p className="text-xs text-destructive">{errors.oldMediaId.message}</p>
      ) : null}
    </div>
  )
}

function ReplacementMediaField({
  oldMedia,
  available,
  search,
  onSearch,
}: {
  oldMedia: OldMediaOption | undefined
  available: ReturnType<typeof useAvailableReplacement>
  search: string
  onSearch: (value: string) => void
}) {
  const {
    register,
    formState: { errors },
  } = useFormContext<ResolveFormValues>()
  const data = available.data
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="ticket-replace-media" className="text-sm font-medium">
        Medio de reemplazo
      </label>
      <Input
        type="search"
        aria-label="Buscar medio de reemplazo"
        placeholder="Buscar medio disponible…"
        value={search}
        onChange={(event) => onSearch(event.target.value)}
      />
      <Select id="ticket-replace-media" {...register('replacementMediaId')}>
        <option value="">
          {oldMedia ? 'Selecciona un medio' : 'Selecciona el medio a reponer'}
        </option>
        {data.items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.identifier ?? 'Sin folio'} · {item.mediaTypeName}
          </option>
        ))}
      </Select>
      {available.query.isFetching ? (
        <p className="text-xs text-muted-foreground">Buscando medios…</p>
      ) : null}
      {errors.replacementMediaId?.message ? (
        <p className="text-xs text-destructive">
          {errors.replacementMediaId.message}
        </p>
      ) : null}
    </div>
  )
}

function DestinationField() {
  const {
    register,
    formState: { errors },
  } = useFormContext<ResolveFormValues>()
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor="ticket-replace-destination"
        className="text-sm font-medium"
      >
        Destino del medio anterior
      </label>
      <Select id="ticket-replace-destination" {...register('oldMediaAction')}>
        <option value="">Selecciona una opción</option>
        <option value="return">Devolver a disponibles</option>
        <option value="retire">Dar de baja definitiva</option>
      </Select>
      {errors.oldMediaAction?.message ? (
        <p className="text-xs text-destructive">
          {errors.oldMediaAction.message}
        </p>
      ) : null}
    </div>
  )
}

function ReplacementFormFields({
  ticket,
  oldOptions,
  oldMedia,
  available,
  search,
  onSearch,
  onChangeOld,
}: {
  ticket: TicketDetail
  oldOptions: OldMediaOption[]
  oldMedia: OldMediaOption | undefined
  available: ReturnType<typeof useAvailableReplacement>
  search: string
  onSearch: (value: string) => void
  onChangeOld: () => void
}) {
  const { register } = useFormContext<ResolveFormValues>()
  return (
    <>
      {available.query.error ? (
        <ErrorAlert error={available.query.error} />
      ) : null}
      <FormSection title="Resolución">
        <OutcomeField />
        <OldMediaField
          ticket={ticket}
          options={oldOptions}
          onChangeOld={onChangeOld}
        />
        <ReplacementMediaField
          oldMedia={oldMedia}
          available={available}
          search={search}
          onSearch={onSearch}
        />
        <DestinationField />
        <div className="flex flex-col gap-2">
          <label
            htmlFor="ticket-replacement-note"
            className="text-sm font-medium"
          >
            Nota de resolución (opcional)
          </label>
          <Textarea
            id="ticket-replacement-note"
            maxLength={1000}
            {...register('note')}
          />
        </div>
      </FormSection>
    </>
  )
}

type ReplacementFormProps = {
  ticket: TicketDetail
  oldOptions: OldMediaOption[]
  onClose: () => void
}

function ReplacementForm({
  ticket,
  oldOptions,
  onClose,
}: ReplacementFormProps) {
  const [search, setSearch] = useState('')
  const schema = useMemo(() => resolveFormSchema(ticket.type), [ticket.type])
  const form = useForm<ResolveFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      outcome: defaultOutcome(ticket.type),
      mediaAction: '',
      oldMediaId: initialOldMediaId(ticket),
      oldMediaAction:
        requestedString(ticket, 'oldMediaAction') === 'return'
          ? 'return'
          : requestedString(ticket, 'oldMediaAction') === 'retire'
            ? 'retire'
            : '',
      replacementMediaId: requestedString(ticket, 'replacementMediaId'),
    },
  })
  const oldMediaId = useWatch({ control: form.control, name: 'oldMediaId' })
  const oldMedia = oldOptions.find((item) => item.id === oldMediaId)
  const available = useAvailableReplacement(oldMedia, search)
  const mutation = useReplacementMutation(ticket.id, onClose)
  const submit = form.handleSubmit((values) =>
    mutation.mutate(replacementPayload(values)),
  )
  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
        <ReplacementFormFields
          ticket={ticket}
          oldOptions={oldOptions}
          oldMedia={oldMedia}
          available={available}
          search={search}
          onSearch={(value) => {
            setSearch(value)
            form.setValue('replacementMediaId', '')
          }}
          onChangeOld={() => {
            form.setValue('replacementMediaId', '')
            setSearch('')
          }}
        />
        <FormActions
          error={mutation.error}
          isPending={mutation.isPending}
          submitLabel="Resolver"
          onCancel={onClose}
        />
      </form>
    </FormProvider>
  )
}

export function TicketReplacementResolve({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const oldMediaState = useReplacementOldMedia(ticket)
  if (oldMediaState.loading) {
    return <p className="text-sm text-muted-foreground">Cargando medios…</p>
  }
  if (oldMediaState.error) return <ErrorAlert error={oldMediaState.error} />
  return (
    <ReplacementForm
      ticket={ticket}
      oldOptions={oldMediaState.options}
      onClose={onClose}
    />
  )
}

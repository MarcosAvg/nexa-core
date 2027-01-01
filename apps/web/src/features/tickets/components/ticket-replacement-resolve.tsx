import { zodResolver } from '@hookform/resolvers/zod'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { useMemo, useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Textarea } from '@/components/ui/textarea'
import {
  AvailableMediaResults,
  FolioSearchInput,
  ReplacementOldMediaSection,
} from '@/features/media'
import { canResolveWithoutChange } from '../domain/ticket-rules'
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

function ReplacementMediaSection({
  oldMedia,
  available,
  search,
  selectedId,
  error,
  onSearch,
  onSelect,
}: {
  oldMedia: OldMediaOption
  available: ReturnType<typeof useAvailableReplacement>
  search: string
  selectedId: string
  error?: string
  onSearch: (value: string) => void
  onSelect: (id: string) => void
}) {
  const data = available.data
  return (
    <FormSection
      title="Medio de reemplazo"
      description={`Busca un medio disponible del tipo ${oldMedia.mediaTypeName}.`}
    >
      <FolioSearchInput
        value={search}
        placeholder="Ingresa folio para buscar…"
        onChange={onSearch}
      />
      <AvailableMediaResults
        items={data.items}
        total={data.total}
        page={data.page}
        pageSize={data.pageSize}
        loading={available.query.isFetching}
        error={available.query.error}
        selectedId={selectedId}
        onSelect={(option) => onSelect(option.id)}
        onPageChange={() => {}}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </FormSection>
  )
}

function NoteSection({
  register,
}: {
  register: ReturnType<typeof useForm<ResolveFormValues>>['register']
}) {
  return (
    <FormSection title="Nota de resolución (opcional)">
      <Textarea
        id="ticket-replacement-note"
        maxLength={1000}
        {...register('note')}
      />
    </FormSection>
  )
}

type ReplacementFormProps = {
  ticket: TicketDetail
  oldMedia: OldMediaOption
  onClose: () => void
}

function ReplacementForm({ ticket, oldMedia, onClose }: ReplacementFormProps) {
  const [search, setSearch] = useState('')
  const schema = useMemo(() => resolveFormSchema(ticket.type), [ticket.type])
  const form = useForm<ResolveFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      mediaAction: '',
      oldMediaId: initialOldMediaId(ticket),
      oldMediaAction:
        requestedString(ticket, 'oldMediaAction') === 'return'
          ? 'return'
          : 'retire',
      replacementMediaId: requestedString(ticket, 'replacementMediaId'),
    },
  })
  const oldMediaAction = useWatch({
    control: form.control,
    name: 'oldMediaAction',
  })
  const replacementId = useWatch({
    control: form.control,
    name: 'replacementMediaId',
  })
  const available = useAvailableReplacement(ticket.id, oldMedia, search)
  const mutation = useReplacementMutation(ticket.id, onClose)
  const submit = form.handleSubmit((values) =>
    mutation.mutate(replacementPayload(values)),
  )
  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
        <ReplacementOldMediaSection
          media={oldMedia}
          action={oldMediaAction === 'return' ? 'return' : 'retire'}
          onActionChange={(value) => form.setValue('oldMediaAction', value)}
        />
        <ReplacementMediaSection
          oldMedia={oldMedia}
          available={available}
          search={search}
          selectedId={replacementId ?? ''}
          error={form.formState.errors.replacementMediaId?.message}
          onSearch={(value) => {
            setSearch(value)
            form.setValue('replacementMediaId', '')
          }}
          onSelect={(id) => form.setValue('replacementMediaId', id)}
        />
        <NoteSection register={form.register} />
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
  const requestedId = initialOldMediaId(ticket)
  const fixed = ticket.targetPersonId
    ? oldMediaState.options.find((item) => item.id === requestedId)
    : oldMediaState.options[0]
  if (!fixed) {
    if (!ticket.targetPersonId) return null
    const canSkip = canResolveWithoutChange(ticket)
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          El medio solicitado ya no está asignado a la persona.
        </p>
        <p className="text-sm text-muted-foreground">
          {canSkip
            ? 'Usa «Resolver sin cambio» o rechaza el tiquet.'
            : 'Rechaza el tiquet o crea una nueva solicitud.'}
        </p>
      </div>
    )
  }
  return <ReplacementForm ticket={ticket} oldMedia={fixed} onClose={onClose} />
}

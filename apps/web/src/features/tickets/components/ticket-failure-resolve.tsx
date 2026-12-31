import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { ResolutionNoteField } from '@/components/shared/resolution-note-field'
import { Select } from '@/components/ui/select'
import {
  AvailableMediaResults,
  FolioSearchInput,
  ReplacementOldMediaSection,
} from '@/features/media'
import { FAILURE_OUTCOMES } from '../domain/ticket-rules'
import {
  useTicketFailureResolution,
  type FailureOutcome,
} from '../hooks/use-ticket-failure-resolution'
import type { TicketDetail } from '../schemas'

type FailureForm = ReturnType<typeof useTicketFailureResolution>

function OutcomeField({
  value,
  onChange,
  canReplace,
  loading,
}: {
  value: FailureOutcome
  onChange: (value: FailureOutcome) => void
  canReplace: boolean
  loading: boolean
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="ticket-resolve-outcome" className="text-sm font-medium">
        Resultado de la falla
      </label>
      <Select
        id="ticket-resolve-outcome"
        value={value}
        onChange={(event) => onChange(event.target.value as FailureOutcome)}
      >
        <option value="">Selecciona una opción</option>
        {FAILURE_OUTCOMES.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.value === 'replaced' && !canReplace}
          >
            {option.label}
          </option>
        ))}
      </Select>
      {!loading && !canReplace ? (
        <p className="text-sm text-muted-foreground">
          Solo se puede reponer un medio asignado o entregado.
        </p>
      ) : null}
    </div>
  )
}

function ReplacementMediaSection({
  form,
  mediaTypeName,
}: {
  form: FailureForm
  mediaTypeName: string
}) {
  return (
    <FormSection
      title="Medio de reemplazo"
      description={`Busca un medio disponible del tipo ${mediaTypeName}.`}
    >
      <FolioSearchInput
        value={form.search}
        placeholder="Ingresa folio para buscar…"
        onChange={form.changeSearch}
      />
      <AvailableMediaResults
        items={form.items}
        total={form.total}
        page={form.page}
        pageSize={form.pageSize}
        loading={form.media.isLoading}
        error={form.media.error}
        selectedId={form.replacementId}
        onSelect={(option) => form.selectMedia(option.id)}
        onPageChange={form.setPage}
      />
    </FormSection>
  )
}

function FailureReplacementFields({ form }: { form: FailureForm }) {
  if (form.outcome !== 'replaced') return null
  if (form.loading) {
    return (
      <p className="text-sm text-muted-foreground">Cargando medio objetivo…</p>
    )
  }
  const target = form.targetMedia
  if (!target) {
    return (
      <p className="text-sm text-muted-foreground">
        El medio objetivo no está disponible para reposición.
      </p>
    )
  }
  return (
    <>
      <ReplacementOldMediaSection
        media={target}
        action={form.oldMediaAction}
        onActionChange={form.setOldMediaAction}
      />
      <ReplacementMediaSection
        form={form}
        mediaTypeName={target.mediaTypeName}
      />
    </>
  )
}

function FailureFormBody({
  form,
  onClose,
}: {
  form: FailureForm
  onClose: () => void
}) {
  return (
    <>
      <FormSection title="Resolución" className="gap-3 p-3">
        <OutcomeField
          value={form.outcome}
          onChange={form.changeOutcome}
          canReplace={form.canReplace}
          loading={form.loading}
        />
        <FailureReplacementFields form={form} />
        <ResolutionNoteField value={form.note} onChange={form.setNote} />
      </FormSection>
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        disabled={form.disabled}
        submitLabel={form.submitLabel}
        pendingLabel="Resolviendo…"
        onCancel={onClose}
      />
    </>
  )
}

export function TicketFailureResolve({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const form = useTicketFailureResolution({ ticket, onClose })
  return (
    <>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          form.submit()
        }}
      >
        {form.loadError ? <ErrorAlert error={form.loadError} /> : null}
        <FailureFormBody form={form} onClose={onClose} />
      </form>
      {form.confirmDialog}
    </>
  )
}

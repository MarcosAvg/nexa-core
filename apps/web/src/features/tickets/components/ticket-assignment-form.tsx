import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import {
  AvailableMediaResults,
  CreateAssignmentConfirmation,
  FolioFeedback,
  FolioSearchInput,
  SelectedMediaCard,
} from '@/features/media'
import type { Personnel } from '@/features/personnel'
import { useTicketAssignment } from '../hooks/use-ticket-assignment'
import type { TicketDetail } from '../schemas'
import {
  AssignmentHeader,
  AssignmentNoteField,
  type AssignmentMedia,
  type AssignmentMediaType,
} from './ticket-assignment-parts'

type AssignmentForm = ReturnType<typeof useTicketAssignment>

function AssignmentFolioFields({
  mediaType,
  person,
  form,
}: {
  mediaType: AssignmentMediaType
  person: Personnel
  form: AssignmentForm
}) {
  const personName = `${person.firstName} ${person.lastName}`
  return (
    <FormSection title="Folio" className="gap-3 p-3">
      <FolioSearchInput
        value={form.identifier}
        placeholder="Ingresa folio para buscar o crear…"
        onChange={form.changeIdentifier}
      />
      {form.selection ? (
        <SelectedMediaCard
          option={form.selection}
          person={person}
          onClear={form.clearSelection}
        />
      ) : form.confirmCreate ? (
        <CreateAssignmentConfirmation
          identifier={form.trimmed}
          typeName={mediaType.name}
          personName={personName}
        />
      ) : (
        <FolioFeedback
          mode="assign"
          search={form.trimmed}
          loading={form.checking}
          checked={form.checked}
          exact={form.exact}
          typeName={mediaType.name}
          canCreate={form.canCreate}
        />
      )}
    </FormSection>
  )
}

function AssignmentFormBody({
  ticket,
  mediaType,
  person,
  form,
  onClose,
}: {
  ticket: TicketDetail
  mediaType: AssignmentMediaType
  person: Personnel
  form: AssignmentForm
  onClose: () => void
}) {
  return (
    <>
      <AssignmentHeader ticket={ticket} mediaType={mediaType} />
      <AssignmentFolioFields
        mediaType={mediaType}
        person={person}
        form={form}
      />
      {form.selection === null && !form.confirmCreate ? (
        <AvailableMediaResults
          items={form.items}
          total={form.total}
          page={form.page}
          pageSize={form.pageSize}
          loading={false}
          error={null}
          selectedId=""
          onSelect={form.selectOption}
          onPageChange={form.setPage}
        />
      ) : null}
      <FormSection title="Resolución" className="gap-3 p-3">
        <AssignmentNoteField value={form.note} onChange={form.setNote} />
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

export function AssignmentResolveForm({
  ticket,
  mediaType,
  availableMedia,
  person,
  onClose,
}: {
  ticket: TicketDetail
  mediaType: AssignmentMediaType
  availableMedia: AssignmentMedia[]
  person: Personnel
  onClose: () => void
}) {
  const form = useTicketAssignment({
    ticket,
    mediaType,
    availableMedia,
    person,
    onClose,
  })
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
        <AssignmentFormBody
          ticket={ticket}
          mediaType={mediaType}
          person={person}
          form={form}
          onClose={onClose}
        />
      </form>
      {form.confirmDialog}
    </>
  )
}

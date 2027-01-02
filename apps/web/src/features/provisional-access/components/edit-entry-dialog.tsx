import { FormActions } from '@/components/shared/form-actions'
import { Modal } from '@/components/shared/modal'

import { useEditEntryForm } from '../hooks/use-edit-entry-form'
import type { ProvisionalEntry, ProvisionalOptions } from '../schemas'
import { EditEntryFields } from './edit-entry-fields'

function EditEntryForm({
  entry,
  options,
  onClose,
}: {
  entry: ProvisionalEntry
  options: ProvisionalOptions
  onClose: () => void
}) {
  const form = useEditEntryForm(entry, options, onClose)
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        form.mutation.mutate()
      }}
    >
      <EditEntryFields
        entry={entry}
        options={options}
        reasons={form.reasons}
        location={form.location}
        onLocationChange={form.setLocation}
        external={form.external}
        onExternalChange={form.setExternal}
        reasonId={form.reasonId}
        onReasonChange={form.setReasonId}
        comments={form.comments}
        onCommentsChange={form.setComments}
      />
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        disabled={form.disabled}
        onCancel={onClose}
      />
    </form>
  )
}

export function EditEntryDialog({
  entry,
  options,
  onClose,
}: {
  entry: ProvisionalEntry
  options: ProvisionalOptions
  onClose: () => void
}) {
  return (
    <Modal
      open
      onClose={onClose}
      title="Corregir registro"
      description={`${entry.personName} · ${entry.buildingName}`}
    >
      <EditEntryForm entry={entry} options={options} onClose={onClose} />
    </Modal>
  )
}

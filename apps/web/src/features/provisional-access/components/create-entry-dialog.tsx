import { FormActions } from '@/components/shared/form-actions'
import { Modal } from '@/components/shared/modal'

import { useCreateEntryForm } from '../hooks/use-create-entry-form'
import type { ProvisionalOptions } from '../schemas'
import { CreateEntryFields } from './create-entry-fields'

function CreateEntryForm({
  options,
  onClose,
}: {
  options: ProvisionalOptions
  onClose: () => void
}) {
  const form = useCreateEntryForm(options, onClose)
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        form.mutation.mutate()
      }}
    >
      <CreateEntryFields
        options={options}
        buildings={form.buildings}
        location={form.location}
        onLocationChange={form.setSelectedLocation}
        person={form.person}
        onPersonSelect={form.selectPerson}
        onUnlinkPerson={form.unlinkPerson}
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
        submitLabel="Registrar"
      />
    </form>
  )
}

export function CreateEntryDialog({
  open,
  options,
  onClose,
}: {
  open: boolean
  options: ProvisionalOptions
  onClose: () => void
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registro de acceso provisional"
      description="Busca una persona del inventario o registra directamente una persona externa sin su medio de acceso."
    >
      <CreateEntryForm options={options} onClose={onClose} />
    </Modal>
  )
}

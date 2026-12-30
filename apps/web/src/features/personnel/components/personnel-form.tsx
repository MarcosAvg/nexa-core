import { useState, type FormEventHandler } from 'react'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { Modal } from '@/components/shared/modal'
import {
  TicketRequestNote,
  useConfirmAction,
} from '@/components/shared/use-confirm-action'
import { useAuth } from '@/features/auth'
import type { Personnel } from '../schemas'
import { usePersonnelForm } from '../hooks/use-personnel-form'
import { DuplicateWarning } from './duplicate-warning'
import { PersonnelAccessField } from './personnel-access-field'
import { PersonnelAccountSection, PersonnelFields } from './personnel-fields'

function useCloseGuard(
  isDirty: boolean,
  isPending: boolean,
  onClose: () => void,
) {
  const [showDiscard, setShowDiscard] = useState(false)
  const requestClose = () => {
    if (isPending) return
    if (isDirty) {
      setShowDiscard(true)
      return
    }
    onClose()
  }
  const discardChanges = () => {
    setShowDiscard(false)
    onClose()
  }
  return {
    showDiscard,
    requestClose,
    discardChanges,
    cancelDiscard: () => setShowDiscard(false),
  }
}

function formDescription(item: Personnel | null) {
  return item
    ? 'Actualiza datos y accesos autorizados; los medios se gestionan desde el detalle.'
    : 'Registra datos y accesos autorizados; los medios se gestionan después desde el detalle.'
}

function usePersonnelFormActions(input: {
  item: Personnel | null
  canManage: boolean
  form: ReturnType<typeof usePersonnelForm>
}) {
  const { item, canManage, form } = input
  const confirm = useConfirmAction()
  const submit = form.handleSubmit((values) => {
    if (canManage) {
      form.submitValues(values)
      return
    }
    const action = item ? 'modificación' : 'alta'
    confirm.ask({
      title: item ? 'Solicitar modificación' : 'Solicitar alta',
      message: item
        ? `Se solicitará modificar los datos de ${item.firstName} ${item.lastName}.`
        : 'Se solicitará registrar a una nueva persona.',
      confirmLabel: 'Crear tiquet',
      tone: 'default',
      details: (
        <TicketRequestNote>
          Se creará un tiquet de {action}. El cambio se aplicará cuando una
          persona autorizada lo atienda.
        </TicketRequestNote>
      ),
      onConfirm: () => form.submitValues(values),
    })
  })
  return { submit, confirmDialog: confirm.dialog }
}

function DiscardDialog({
  open,
  onConfirm,
  onClose,
}: {
  open: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <ConfirmDialog
      open={open}
      title="Descartar cambios"
      message="Los datos capturados no se guardarán."
      confirmLabel="Descartar"
      isPending={false}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  )
}

function usePersonnelFormController(
  item: Personnel | null,
  onClose: () => void,
  onCreated?: (person: Personnel) => void,
) {
  const form = usePersonnelForm(item, onClose, onCreated)
  const guard = useCloseGuard(form.isDirty, form.mutation.isPending, onClose)
  const { submit, confirmDialog } = usePersonnelFormActions({
    item,
    canManage: useAuth().can('personnel.manage'),
    form,
  })
  return { form, guard, submit, confirmDialog }
}

function PersonnelFormFields({
  form,
  submit,
  onCancel,
}: {
  form: ReturnType<typeof usePersonnelForm>
  submit: FormEventHandler<HTMLFormElement>
  onCancel: () => void
}) {
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={submit}>
      {form.error ? <ErrorAlert error={form.error} /> : null}
      <DuplicateWarning
        duplicates={form.duplicates}
        units={form.units}
        nodes={form.nodes}
      />
      <PersonnelFields
        register={form.register}
        errors={form.errors}
        control={form.control}
        getValues={form.getValues}
        setValue={form.setValue}
        units={form.units}
        buildings={form.buildings}
        floors={form.floors}
        schedules={form.schedules}
      />
      <PersonnelAccessField
        options={form.accessOptions.data}
        error={form.accessOptions.error}
        loading={form.accessOptions.isLoading}
        buildingId={form.buildingId}
        value={form.access}
        onChange={form.setAccess}
      />
      <PersonnelAccountSection
        register={form.register}
        accounts={form.accounts}
      />
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        onCancel={onCancel}
      />
    </form>
  )
}

export function PersonnelForm({
  item,
  onClose,
  onCreated,
}: {
  item: Personnel | null
  onClose: () => void
  onCreated?: (person: Personnel) => void
}) {
  const { form, guard, submit, confirmDialog } = usePersonnelFormController(
    item,
    onClose,
    onCreated,
  )

  return (
    <>
      <Modal
        open
        onClose={guard.requestClose}
        title={item ? 'Editar persona' : 'Nueva persona'}
        description={formDescription(item)}
        className="max-w-4xl"
        fullScreenOnMobile
      >
        <PersonnelFormFields
          form={form}
          submit={submit}
          onCancel={guard.requestClose}
        />
      </Modal>
      <DiscardDialog
        open={guard.showDiscard}
        onConfirm={guard.discardChanges}
        onClose={guard.cancelDiscard}
      />
      {confirmDialog}
    </>
  )
}

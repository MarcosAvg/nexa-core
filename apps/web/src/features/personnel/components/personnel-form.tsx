import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { notifyTicketCreated } from '@/lib/ticket-notice'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { Modal } from '@/components/shared/modal'
import {
  TicketRequestNote,
  useConfirmAction,
} from '@/components/shared/use-confirm-action'
import { useAuth } from '@/features/auth'
import {
  createPerson,
  formValuesToPayload,
  updatePerson,
} from '../api/personnel-api'
import {
  buildingOptions,
  floorsForBuilding,
  personnelInitialValues,
} from '../domain/personnel-form'
import {
  personnelFormSchema,
  type Personnel,
  type PersonnelFormValues,
} from '../schemas'
import { useDuplicatePeople } from '../hooks/use-duplicate-people'
import { usePersonnelFormOptions } from '../hooks/use-personnel-form-options'
import { DuplicateWarning } from './duplicate-warning'
import { PersonnelFields } from './personnel-fields'

function savePerson(item: Personnel | null, values: PersonnelFormValues) {
  const payload = formValuesToPayload(values)
  return item ? updatePerson(item.id, payload) : createPerson(payload)
}

type PersonnelOutcome = Awaited<ReturnType<typeof savePerson>>

async function handleSavedPerson(input: {
  queryClient: ReturnType<typeof useQueryClient>
  item: Personnel | null
  outcome: PersonnelOutcome
  onClose: () => void
  onCreated?: (person: Personnel) => void
}) {
  const { queryClient, item, outcome, onClose, onCreated } = input
  await queryClient.invalidateQueries({ queryKey: ['personnel'] })
  if (outcome.kind === 'ticket') {
    await queryClient.invalidateQueries({ queryKey: ['tickets'] })
    notifyTicketCreated(
      item ? 'Tiquet de modificación creado' : 'Tiquet de alta creado',
      outcome.duplicates,
    )
    onClose()
    return
  }
  toast.success(item ? 'Persona actualizada' : 'Persona creada')
  onClose()
  if (!item) onCreated?.(outcome.data)
}

function usePersonnelForm(
  item: Personnel | null,
  onClose: () => void,
  onCreated?: (person: Personnel) => void,
) {
  const queryClient = useQueryClient()
  const options = usePersonnelFormOptions()
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    formState: { errors, isDirty },
  } = useForm<PersonnelFormValues>({
    resolver: zodResolver(personnelFormSchema),
    defaultValues: personnelInitialValues(item),
  })
  const buildingId = useWatch({ control, name: 'buildingId' })
  const firstName = useWatch({ control, name: 'firstName' })
  const lastName = useWatch({ control, name: 'lastName' })
  const { duplicates } = useDuplicatePeople(firstName, lastName, item?.id)
  const buildings = useMemo(
    () => buildingOptions(options.nodes),
    [options.nodes],
  )
  const floors = useMemo(
    () => floorsForBuilding(options.nodes, buildingId),
    [options.nodes, buildingId],
  )
  const mutation = useMutation({
    mutationFn: (values: PersonnelFormValues) => savePerson(item, values),
    onSuccess: (outcome) =>
      handleSavedPerson({ queryClient, item, outcome, onClose, onCreated }),
  })
  return {
    ...options,
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    errors,
    isDirty,
    duplicates,
    buildings,
    floors,
    mutation,
  }
}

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
    ? 'Actualiza los datos base. Los accesos y medios se gestionan desde el detalle.'
    : 'Registra los datos base; después podrás continuar con accesos y medios.'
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
      form.mutation.mutate(values)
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
      onConfirm: () => form.mutation.mutate(values),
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
            accounts={form.accounts}
            schedules={form.schedules}
          />
          <FormActions
            error={form.mutation.error}
            isPending={form.mutation.isPending}
            onCancel={guard.requestClose}
          />
        </form>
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

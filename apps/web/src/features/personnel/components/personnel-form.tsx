import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { Modal } from '@/components/shared/modal'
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
import { usePersonnelFormOptions } from '../hooks/use-personnel-form-options'
import { PersonnelFields } from './personnel-fields'

function savePerson(item: Personnel | null, values: PersonnelFormValues) {
  const payload = formValuesToPayload(values)
  return item ? updatePerson(item.id, payload) : createPerson(payload)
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
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success(item ? 'Persona actualizada' : 'Persona creada')
      onClose()
      if (!item) onCreated?.(saved)
    },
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

export function PersonnelForm({
  item,
  onClose,
  onCreated,
}: {
  item: Personnel | null
  onClose: () => void
  onCreated?: (person: Personnel) => void
}) {
  const form = usePersonnelForm(item, onClose, onCreated)
  const guard = useCloseGuard(form.isDirty, form.mutation.isPending, onClose)

  return (
    <>
      <Modal
        open
        onClose={guard.requestClose}
        title={item ? 'Editar persona' : 'Nueva persona'}
        className="max-w-2xl"
      >
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit((values) => form.mutation.mutate(values))}
        >
          <p className="text-sm text-muted-foreground">
            {item
              ? 'Edita los datos base. Los accesos autorizados y los medios se gestionan desde el detalle de la persona.'
              : 'Registra los datos base. Al guardar se abrirá el detalle para autorizar accesos y asignar medios.'}
          </p>
          {form.error ? <ErrorAlert error={form.error} /> : null}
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
          />
          <FormActions
            error={form.mutation.error}
            isPending={form.mutation.isPending}
            onCancel={guard.requestClose}
          />
        </form>
      </Modal>
      <ConfirmDialog
        open={guard.showDiscard}
        title="Descartar cambios"
        message="Los datos capturados no se guardarán."
        confirmLabel="Descartar"
        isPending={false}
        onConfirm={guard.discardChanges}
        onClose={guard.cancelDiscard}
      />
    </>
  )
}

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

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

function usePersonnelForm(item: Personnel | null, onClose: () => void) {
  const queryClient = useQueryClient()
  const options = usePersonnelFormOptions()
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<PersonnelFormValues>({
    resolver: zodResolver(personnelFormSchema),
    defaultValues: personnelInitialValues(item),
  })
  const buildingId = useWatch({ control, name: 'buildingNodeId' })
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success(item ? 'Persona actualizada' : 'Persona creada')
      onClose()
    },
  })
  return {
    ...options,
    register,
    handleSubmit,
    control,
    errors,
    buildings,
    floors,
    mutation,
  }
}

export function PersonnelForm({
  item,
  onClose,
}: {
  item: Personnel | null
  onClose: () => void
}) {
  const form = usePersonnelForm(item, onClose)
  return (
    <Modal
      open
      onClose={onClose}
      title={item ? 'Editar persona' : 'Nueva persona'}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => form.mutation.mutate(values))}
      >
        {form.error ? <ErrorAlert error={form.error} /> : null}
        <PersonnelFields
          register={form.register}
          errors={form.errors}
          control={form.control}
          units={form.units}
          buildings={form.buildings}
          floors={form.floors}
          accounts={form.accounts}
        />
        <FormActions
          error={form.mutation.error}
          isPending={form.mutation.isPending}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}

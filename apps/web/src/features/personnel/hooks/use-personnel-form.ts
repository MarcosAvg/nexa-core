import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { notifyTicketCreated } from '@/lib/ticket-notice'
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
  type PersonAccessPayload,
  type Personnel,
  type PersonnelFormValues,
} from '../schemas'
import { useDuplicatePeople } from './use-duplicate-people'
import { usePersonnelAccess } from './use-personnel-access'
import { usePersonnelFormOptions } from './use-personnel-form-options'

function savePerson(
  item: Personnel | null,
  values: PersonnelFormValues,
  access?: PersonAccessPayload,
) {
  const payload = formValuesToPayload(values, access)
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

export function usePersonnelForm(
  item: Personnel | null,
  onClose: () => void,
  onCreated?: (person: Personnel) => void,
) {
  const queryClient = useQueryClient()
  const options = usePersonnelFormOptions()
  const accessState = usePersonnelAccess(item)
  const { register, handleSubmit, control, getValues, setValue, formState } =
    useForm<PersonnelFormValues>({
      resolver: zodResolver(personnelFormSchema),
      defaultValues: personnelInitialValues(item),
    })
  const { errors, isDirty } = formState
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
    mutationFn: (input: {
      values: PersonnelFormValues
      access?: PersonAccessPayload
    }) => savePerson(item, input.values, input.access),
    onSuccess: (outcome) =>
      handleSavedPerson({ queryClient, item, outcome, onClose, onCreated }),
  })
  const submitValues = (values: PersonnelFormValues) =>
    mutation.mutate({ values, access: accessState.accessForSubmit })
  return {
    ...options,
    ...accessState,
    submitValues,
    buildingId,
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    errors,
    isDirty: isDirty || accessState.accessDirty,
    duplicates,
    buildings,
    floors,
    mutation,
  }
}

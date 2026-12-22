import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { Modal } from '@/components/shared/modal'
import { fetchUserOptions } from '@/features/authorization'
import { useAuth } from '@/features/auth'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
} from '@/features/structure'
import { structureKeys } from '@/lib/query-keys'
import {
  createPerson,
  formValuesToPayload,
  updatePerson,
} from '../api/personnel-api'
import { buildingOptions, floorsForBuilding } from '../domain/personnel-form'
import {
  personnelFormSchema,
  type Personnel,
  type PersonnelFormValues,
} from '../schemas'
import {
  PersonAccountField,
  PersonBasicFields,
  PersonLocationFields,
  PersonScheduleFields,
} from './personnel-form-fields'

function initialValues(item: Personnel | null): PersonnelFormValues {
  if (!item) {
    return {
      firstName: '',
      lastName: '',
      employeeNumber: '',
      organizationalUnitId: '',
      areaTeam: '',
      position: '',
      buildingNodeId: '',
      baseFloorNodeId: '',
      scheduleStartTime: '08:00',
      scheduleEndTime: '17:00',
      scheduleDays: [1, 2, 3, 4, 5],
      userId: '',
    }
  }
  return {
    firstName: item.firstName,
    lastName: item.lastName,
    employeeNumber: item.employeeNumber ?? '',
    organizationalUnitId: item.organizationalUnitId,
    areaTeam: item.areaTeam,
    position: item.position,
    buildingNodeId: item.buildingNodeId,
    baseFloorNodeId: item.baseFloorNodeId,
    scheduleStartTime: item.scheduleStartTime,
    scheduleEndTime: item.scheduleEndTime,
    scheduleDays: item.scheduleDays,
    userId: item.userId ?? '',
  }
}

function usePersonnelOptions() {
  const canUsers = useAuth().can('users.view')
  const units = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
  })
  const nodes = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
  })
  const accounts = useQuery({
    queryKey: ['authorization', 'user-options'],
    queryFn: fetchUserOptions,
    enabled: canUsers,
  })
  return {
    units: units.data ?? [],
    nodes: nodes.data ?? [],
    accounts: accounts.data ?? [],
    error: units.error ?? nodes.error ?? accounts.error,
  }
}

function savePerson(item: Personnel | null, values: PersonnelFormValues) {
  const payload = formValuesToPayload(values)
  return item ? updatePerson(item.id, payload) : createPerson(payload)
}

function usePersonnelForm(item: Personnel | null, onClose: () => void) {
  const queryClient = useQueryClient()
  const options = usePersonnelOptions()
  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<PersonnelFormValues>({
    resolver: zodResolver(personnelFormSchema),
    defaultValues: initialValues(item),
  })
  const buildingId = watch('buildingNodeId')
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
        <PersonBasicFields register={form.register} errors={form.errors} />
        <PersonLocationFields
          register={form.register}
          errors={form.errors}
          units={form.units}
          buildings={form.buildings}
          floors={form.floors}
        />
        <PersonScheduleFields
          register={form.register}
          errors={form.errors}
          control={form.control}
        />
        <PersonAccountField register={form.register} accounts={form.accounts} />
        <FormActions
          error={form.mutation.error}
          isPending={form.mutation.isPending}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}

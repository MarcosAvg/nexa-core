import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { FormActions } from '@/components/shared/form-actions'
import { Modal } from '@/components/shared/modal'
import { authorizationKeys } from '@/lib/query-keys'
import { createRole, updateRole } from '../api/authorization-api'
import {
  roleFormSchema,
  type CapabilityDto,
  type Role,
  type RoleFormValues,
} from '../schemas'
import { RoleFormFields } from './role-form-fields'

function saveRole(role: Role | null, values: RoleFormValues): Promise<Role> {
  return role ? updateRole(role.id, values) : createRole(values)
}

function roleFormTitle(role: Role | null): string {
  return role ? 'Editar rol' : 'Nuevo rol'
}

function roleSavedMessage(role: Role | null): string {
  return role ? 'Rol actualizado' : 'Rol creado'
}

function useSaveRole(role: Role | null, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: RoleFormValues) => saveRole(role, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authorizationKeys.roles })
      await queryClient.invalidateQueries({
        queryKey: ['authorization', 'users'],
      })
      toast.success(roleSavedMessage(role))
      onClose()
    },
  })
}

export function RoleForm({
  role,
  capabilities,
  onClose,
}: {
  role: Role | null
  capabilities: CapabilityDto[]
  onClose: () => void
}) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<RoleFormValues>({
    resolver: zodResolver(roleFormSchema),
    defaultValues: {
      name: role?.name ?? '',
      description: role?.description ?? '',
      capabilityCodes: role?.capabilityCodes ?? [],
    },
  })
  const mutation = useSaveRole(role, onClose)

  return (
    <Modal
      open
      onClose={onClose}
      title={roleFormTitle(role)}
      description="Agrupa las acciones que podrá realizar una cuenta; el alcance se asigna en cada cuenta."
      className="max-w-2xl"
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <RoleFormFields
          register={register}
          errors={errors}
          control={control}
          capabilities={capabilities}
        />
        <FormActions
          error={mutation.error}
          isPending={mutation.isPending}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}

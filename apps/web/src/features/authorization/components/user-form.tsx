import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import {
  createUser,
  updateUser,
  type UserUpdatePayload,
} from '../api/authorization-api'
import {
  userCreateFormSchema,
  userEditFormSchema,
  type Role,
  type User,
  type UserFormValues,
} from '../schemas'
import { UserAccessFields, UserCredentialsFields } from './user-form-fields'

function initialUserValues(user: User | null): UserFormValues {
  if (!user) {
    return {
      fullName: '',
      email: '',
      password: '',
      roleId: '',
      hasGlobalScope: false,
      isActive: true,
    }
  }
  return {
    fullName: user.fullName,
    email: user.email,
    password: '',
    roleId: user.roleId ?? '',
    hasGlobalScope: user.hasGlobalScope,
    isActive: user.isActive,
  }
}

function submitUser(user: User | null, values: UserFormValues): Promise<User> {
  if (!user) {
    return createUser({
      email: values.email,
      fullName: values.fullName,
      password: values.password,
      roleId: values.roleId,
      hasGlobalScope: values.hasGlobalScope,
    })
  }
  const payload: UserUpdatePayload = {
    email: values.email,
    fullName: values.fullName,
    roleId: values.roleId,
    isActive: values.isActive,
    hasGlobalScope: values.hasGlobalScope,
  }
  if (values.password) payload.password = values.password
  return updateUser(user.id, payload)
}

function userFormTitle(user: User | null): string {
  return user ? 'Editar cuenta' : 'Nueva cuenta'
}

function userSavedMessage(user: User | null): string {
  return user ? 'Cuenta actualizada' : 'Cuenta creada'
}

function useSaveUser(user: User | null, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: UserFormValues) => submitUser(user, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['authorization', 'users'],
      })
      toast.success(userSavedMessage(user))
      onClose()
    },
  })
}

export function UserForm({
  user,
  roles,
  onClose,
}: {
  user: User | null
  roles: Role[]
  onClose: () => void
}) {
  const schema = user ? userEditFormSchema : userCreateFormSchema
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UserFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialUserValues(user),
  })
  const mutation = useSaveUser(user, onClose)

  return (
    <Modal
      open
      onClose={onClose}
      title={userFormTitle(user)}
      description="La cuenta inicia sesión con su correo y contraseña; su rol y alcance definen lo que puede ver y hacer."
      className="max-w-xl"
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <FormSection title="Datos de acceso">
          <UserCredentialsFields
            register={register}
            errors={errors}
            isEditing={Boolean(user)}
          />
        </FormSection>
        <FormSection title="Rol y alcance">
          <UserAccessFields
            register={register}
            errors={errors}
            roles={roles}
            isEditing={Boolean(user)}
          />
        </FormSection>
        <FormActions
          error={mutation.error}
          isPending={mutation.isPending}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}

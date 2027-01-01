import type { FieldErrors, UseFormRegister } from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import type { Role, UserFormValues } from '../schemas'

type FieldProps = {
  register: UseFormRegister<UserFormValues>
  errors: FieldErrors<UserFormValues>
}

export function UserCredentialsFields({
  register,
  errors,
  isEditing,
}: FieldProps & { isEditing: boolean }) {
  return (
    <>
      <FormField
        id="user-full-name"
        label="Nombre completo"
        autoComplete="name"
        error={errors.fullName?.message}
        {...register('fullName')}
      />
      <FormField
        id="user-email"
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <FormField
        id="user-password"
        label={
          isEditing
            ? 'Nueva contraseña (opcional, mínimo 12 caracteres)'
            : 'Contraseña inicial (mínimo 12 caracteres)'
        }
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
    </>
  )
}

export function UserAccessFields({
  register,
  errors,
  roles,
  isEditing,
}: FieldProps & { roles: Role[]; isEditing: boolean }) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="user-role">Rol</Label>
        <Select
          id="user-role"
          aria-invalid={Boolean(errors.roleId)}
          {...register('roleId')}
        >
          <option value="">Selecciona un rol</option>
          {roles
            .filter((role) => role.isActive)
            .map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
        </Select>
        {errors.roleId ? (
          <p className="text-xs text-destructive">{errors.roleId.message}</p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          El rol define qué acciones puede realizar la cuenta.
        </p>
      </div>
      <div className="flex min-h-11 items-center gap-2 text-sm">
        <Checkbox id="user-global-scope" {...register('hasGlobalScope')} />
        <label htmlFor="user-global-scope">
          Acceso a toda la instancia (sin límite de edificios ni unidades)
        </label>
      </div>
      {isEditing ? (
        <div className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox id="user-active" {...register('isActive')} />
          <label htmlFor="user-active">Cuenta activa</label>
        </div>
      ) : null}
    </>
  )
}

import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { FormSection } from '@/components/shared/form-section'
import { Textarea } from '@/components/ui/textarea'
import type { CapabilityDto, RoleFormValues } from '../schemas'
import { CapabilityChecklist } from './capability-checklist'

export function RoleFormFields({
  register,
  errors,
  control,
  capabilities,
}: {
  register: UseFormRegister<RoleFormValues>
  errors: FieldErrors<RoleFormValues>
  control: Control<RoleFormValues>
  capabilities: CapabilityDto[]
}) {
  return (
    <>
      <FormSection title="Datos del rol">
        <FormField
          id="role-name"
          label="Nombre"
          error={errors.name?.message}
          {...register('name')}
        />
        <div className="flex flex-col gap-2">
          <label htmlFor="role-description" className="text-sm font-medium">
            Descripción
          </label>
          <Textarea
            id="role-description"
            aria-invalid={Boolean(errors.description)}
            {...register('description')}
          />
        </div>
      </FormSection>
      <FormSection title="Capacidades" description="Permisos atómicos del rol.">
        <Controller
          control={control}
          name="capabilityCodes"
          render={({ field }) => (
            <CapabilityChecklist
              capabilities={capabilities}
              selected={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </FormSection>
    </>
  )
}

import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Checkbox } from '@/components/ui/checkbox'
import { subtreeIds } from '@/lib/tree'
import type { OrganizationalUnit } from '../schemas'
import { OrgUnitParentPicker } from './org-unit-parent-picker'

type UnitFormValues = {
  name: string
  parentId: string
  isActive: boolean
}

type Props = {
  register: UseFormRegister<UnitFormValues>
  errors: FieldErrors<UnitFormValues>
}

export function OrgUnitPrimaryFields({ register, errors }: Props) {
  return (
    <FormField
      id="unit-name"
      label="Nombre de la unidad"
      error={errors.name?.message}
      {...register('name')}
    />
  )
}

export function OrgUnitRelationFields({
  register,
  control,
  errors,
  units,
  itemId,
  editing,
}: {
  register: UseFormRegister<UnitFormValues>
  control: Control<UnitFormValues>
  errors: FieldErrors<UnitFormValues>
  units: OrganizationalUnit[]
  itemId?: string
  editing: boolean
}) {
  const excludeIds = itemId ? subtreeIds(units, itemId) : new Set<string>()
  return (
    <>
      <Controller
        control={control}
        name="parentId"
        render={({ field }) => (
          <OrgUnitParentPicker
            units={units}
            value={field.value}
            onChange={field.onChange}
            excludeIds={excludeIds}
          />
        )}
      />
      {errors.parentId?.message ? (
        <p className="text-xs text-destructive">{errors.parentId.message}</p>
      ) : null}
      {editing ? (
        <div className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox id="unit-active" {...register('isActive')} />
          <label htmlFor="unit-active">Unidad activa</label>
        </div>
      ) : null}
    </>
  )
}

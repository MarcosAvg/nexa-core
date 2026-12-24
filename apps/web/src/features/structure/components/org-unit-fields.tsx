import type { FieldErrors, UseFormRegister } from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Checkbox } from '@/components/ui/checkbox'
import { Select } from '@/components/ui/select'
import type { FlatScopeNode } from '@/lib/tree'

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
      label="Nombre"
      error={errors.name?.message}
      {...register('name')}
    />
  )
}

export function OrgUnitRelationFields({
  register,
  parentOptions,
  itemId,
  editing,
}: {
  register: UseFormRegister<UnitFormValues>
  parentOptions: Array<FlatScopeNode & { id: string; name: string }>
  itemId?: string
  editing: boolean
}) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor="unit-parent" className="text-sm font-medium">
          Unidad padre
        </label>
        <Select id="unit-parent" {...register('parentId')}>
          <option value="">Sin unidad padre</option>
          {parentOptions
            .filter((unit) => unit.id !== itemId)
            .map((unit) => (
              <option key={unit.id} value={unit.id}>
                {'— '.repeat(Math.min(unit.depth, 5))}
                {unit.name}
              </option>
            ))}
        </Select>
      </div>
      {editing ? (
        <div className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox id="unit-active" {...register('isActive')} />
          <label htmlFor="unit-active">Unidad activa</label>
        </div>
      ) : null}
    </>
  )
}

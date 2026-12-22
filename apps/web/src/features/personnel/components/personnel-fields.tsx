import type { Control, FieldErrors, UseFormRegister } from 'react-hook-form'

import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import type { PersonnelFormValues } from '../schemas'
import {
  PersonAccountField,
  PersonBasicFields,
  PersonLocationFields,
  PersonScheduleFields,
} from './personnel-form-fields'

export function PersonnelFields({
  register,
  errors,
  control,
  units,
  buildings,
  floors,
  accounts,
}: {
  register: UseFormRegister<PersonnelFormValues>
  errors: FieldErrors<PersonnelFormValues>
  control: Control<PersonnelFormValues>
  units: OrganizationalUnit[]
  buildings: LocationNode[]
  floors: LocationNode[]
  accounts: Array<{ id: string; fullName: string; email: string }>
}) {
  return (
    <>
      <PersonBasicFields register={register} errors={errors} />
      <PersonLocationFields
        register={register}
        errors={errors}
        units={units}
        buildings={buildings}
        floors={floors}
      />
      <PersonScheduleFields
        register={register}
        errors={errors}
        control={control}
      />
      <PersonAccountField register={register} accounts={accounts} />
    </>
  )
}

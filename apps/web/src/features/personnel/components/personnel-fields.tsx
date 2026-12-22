import type { Control, FieldErrors, UseFormRegister } from 'react-hook-form'

import { FormSection } from '@/components/shared/form-section'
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
      <FormSection
        title="Datos personales"
        description="Identificación y puesto."
      >
        <PersonBasicFields register={register} errors={errors} />
      </FormSection>
      <FormSection title="Adscripción y ubicación">
        <PersonLocationFields
          register={register}
          errors={errors}
          units={units}
          buildings={buildings}
          floors={floors}
        />
      </FormSection>
      <FormSection title="Horario" description="Días y rango horario laboral.">
        <PersonScheduleFields
          register={register}
          errors={errors}
          control={control}
        />
      </FormSection>
      <FormSection title="Cuenta vinculada">
        <PersonAccountField register={register} accounts={accounts} />
      </FormSection>
    </>
  )
}

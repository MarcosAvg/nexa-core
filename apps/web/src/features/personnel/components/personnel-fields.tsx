import type {
  Control,
  FieldErrors,
  UseFormGetValues,
  UseFormRegister,
  UseFormSetValue,
} from 'react-hook-form'

import { FormSection } from '@/components/shared/form-section'
import type {
  LocationNode,
  OrganizationalUnit,
  Schedule,
} from '@/features/structure'
import type { PersonnelFormValues } from '../schemas'
import {
  PersonAccountField,
  PersonBasicFields,
  PersonScheduleFields,
} from './personnel-form-fields'
import { PersonLocationFields } from './personnel-location-fields'

export function PersonnelFields({
  register,
  errors,
  control,
  getValues,
  setValue,
  units,
  buildings,
  floors,
  accounts,
  schedules,
}: {
  register: UseFormRegister<PersonnelFormValues>
  errors: FieldErrors<PersonnelFormValues>
  control: Control<PersonnelFormValues>
  getValues: UseFormGetValues<PersonnelFormValues>
  setValue: UseFormSetValue<PersonnelFormValues>
  units: OrganizationalUnit[]
  buildings: LocationNode[]
  floors: LocationNode[]
  accounts: Array<{ id: string; fullName: string; email: string }>
  schedules: Schedule[]
}) {
  return (
    <>
      <FormSection title="Datos personales" className="gap-3 p-3">
        <PersonBasicFields register={register} errors={errors} />
      </FormSection>
      <FormSection title="Adscripción y ubicación" className="gap-3 p-3">
        <PersonLocationFields
          register={register}
          errors={errors}
          getValues={getValues}
          setValue={setValue}
          units={units}
          buildings={buildings}
          floors={floors}
        />
      </FormSection>
      <FormSection title="Jornada" className="gap-3 p-3">
        <PersonScheduleFields
          register={register}
          errors={errors}
          control={control}
          schedules={schedules}
        />
      </FormSection>
      <AccountSection register={register} accounts={accounts} />
    </>
  )
}

function AccountSection({
  register,
  accounts,
}: {
  register: UseFormRegister<PersonnelFormValues>
  accounts: Array<{ id: string; fullName: string; email: string }>
}) {
  return (
    <FormSection title="Cuenta vinculada" className="gap-3 p-3">
      <PersonAccountField register={register} accounts={accounts} />
    </FormSection>
  )
}

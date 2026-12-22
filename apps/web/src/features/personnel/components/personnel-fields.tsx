import type {
  Control,
  FieldErrors,
  UseFormGetValues,
  UseFormRegister,
  UseFormSetValue,
} from 'react-hook-form'

import { FormSection } from '@/components/shared/form-section'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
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
}) {
  return (
    <>
      <FormSection
        title="Datos personales"
        description="Identificación, puesto y área."
      >
        <PersonBasicFields register={register} errors={errors} />
      </FormSection>
      <FormSection
        title="Adscripción y lugar de trabajo"
        description="Unidad organizacional, edificio y piso base."
      >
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
      <FormSection
        title="Jornada"
        description="Días laborables y rango de horario."
      >
        <PersonScheduleFields
          register={register}
          errors={errors}
          control={control}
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
    <FormSection
      title="Cuenta vinculada"
      description="Opcional. Vincular una cuenta no crea una cuenta nueva."
    >
      <PersonAccountField register={register} accounts={accounts} />
    </FormSection>
  )
}

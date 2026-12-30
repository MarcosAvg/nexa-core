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
    </>
  )
}

export function PersonnelAccountSection({
  register,
  accounts,
}: {
  register: UseFormRegister<PersonnelFormValues>
  accounts: Array<{ id: string; fullName: string; email: string }>
}) {
  return (
    <details className="group rounded-xl border bg-card p-4 lg:p-5">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="text-muted-foreground transition-transform group-open:rotate-90"
        >
          ›
        </span>
        Cuenta vinculada
      </summary>
      <div className="mt-3">
        <PersonAccountField register={register} accounts={accounts} />
      </div>
    </details>
  )
}

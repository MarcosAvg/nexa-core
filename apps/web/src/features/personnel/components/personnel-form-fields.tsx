import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Select } from '@/components/ui/select'
import type { Schedule } from '@/features/structure'
import type { PersonnelFormValues } from '../schemas'

type BasicProps = {
  register: UseFormRegister<PersonnelFormValues>
  errors: FieldErrors<PersonnelFormValues>
}

export function PersonBasicFields({ register, errors }: BasicProps) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          id="person-first-name"
          label="Nombres"
          error={errors.firstName?.message}
          {...register('firstName')}
        />
        <FormField
          id="person-last-name"
          label="Apellidos"
          error={errors.lastName?.message}
          {...register('lastName')}
        />
        <div className="sm:col-span-2">
          <FormField
            id="person-employee-number"
            label="Número de empleado (opcional)"
            error={errors.employeeNumber?.message}
            {...register('employeeNumber')}
          />
        </div>
        <FormField
          id="person-area"
          label="Área o equipo"
          error={errors.areaTeam?.message}
          {...register('areaTeam')}
        />
        <FormField
          id="person-position"
          label="Puesto o función"
          error={errors.position?.message}
          {...register('position')}
        />
        <FormField
          id="person-email"
          type="email"
          label="Correo electrónico (opcional)"
          error={errors.email?.message}
          {...register('email')}
        />
        <FormField
          id="person-phone"
          type="tel"
          label="Teléfono (opcional)"
          placeholder="Extensión o teléfono"
          error={errors.phone?.message}
          {...register('phone')}
        />
      </div>
    </>
  )
}

type UseRegister = UseFormRegister<PersonnelFormValues>

export function PersonAccountField({
  register,
  accounts,
}: {
  register: UseRegister
  accounts: Array<{ id: string; fullName: string; email: string }>
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="person-user" className="text-sm font-medium">
        Cuenta vinculada (opcional)
      </label>
      <Select id="person-user" {...register('userId')}>
        <option value="">Sin cuenta vinculada</option>
        {accounts.map((account) => (
          <option key={account.id} value={account.id}>
            {account.fullName} · {account.email}
          </option>
        ))}
      </Select>
    </div>
  )
}

function ScheduleField({
  control,
  schedules,
}: {
  control: Control<PersonnelFormValues>
  schedules: Schedule[]
}) {
  return (
    <Controller
      control={control}
      name="scheduleId"
      render={({ field, fieldState }) => (
        <div className="flex flex-col gap-2">
          <label htmlFor="person-schedule" className="text-sm font-medium">
            Horario
          </label>
          <Select
            id="person-schedule"
            aria-invalid={Boolean(fieldState.error)}
            value={field.value}
            onChange={field.onChange}
          >
            <option value="">Selecciona un horario</option>
            {schedules.map((schedule) => (
              <option key={schedule.id} value={schedule.id}>
                {schedule.name}
              </option>
            ))}
          </Select>
          {fieldState.error ? (
            <p className="text-xs text-destructive">
              {fieldState.error.message}
            </p>
          ) : null}
        </div>
      )}
    />
  )
}

export function PersonScheduleFields({
  register,
  errors,
  control,
  schedules,
}: BasicProps & {
  control: Control<PersonnelFormValues>
  schedules: Schedule[]
}) {
  return (
    <div className="flex flex-col gap-3">
      <ScheduleField control={control} schedules={schedules} />
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          id="schedule-start"
          label="Hora de entrada"
          type="time"
          error={errors.scheduleStartTime?.message}
          {...register('scheduleStartTime')}
        />
        <FormField
          id="schedule-end"
          label="Hora de salida"
          type="time"
          error={errors.scheduleEndTime?.message}
          {...register('scheduleEndTime')}
        />
      </div>
    </div>
  )
}

import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Checkbox } from '@/components/ui/checkbox'
import { Select } from '@/components/ui/select'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { dayLabels } from '../domain/labels'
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
        <FormField
          id="person-employee-number"
          label="Número de empleado (opcional)"
          error={errors.employeeNumber?.message}
          {...register('employeeNumber')}
        />
        <FormField
          id="person-position"
          label="Puesto o función"
          error={errors.position?.message}
          {...register('position')}
        />
        <div className="sm:col-span-2">
          <FormField
            id="person-area"
            label="Área o equipo"
            error={errors.areaTeam?.message}
            {...register('areaTeam')}
          />
        </div>
      </div>
    </>
  )
}

function PersonFloorField({
  register,
  errors,
  floors,
}: BasicProps & { floors: LocationNode[] }) {
  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <label htmlFor="person-floor" className="text-sm font-medium">
        Piso base
      </label>
      <Select id="person-floor" {...register('baseFloorNodeId')}>
        <option value="">Selecciona un piso</option>
        {floors.map((floor) => (
          <option key={floor.id} value={floor.id}>
            {floor.name}
          </option>
        ))}
      </Select>
      {errors.baseFloorNodeId ? (
        <p className="text-xs text-destructive">
          {errors.baseFloorNodeId.message}
        </p>
      ) : null}
    </div>
  )
}

export function PersonLocationFields({
  register,
  errors,
  units,
  buildings,
  floors,
}: BasicProps & {
  units: OrganizationalUnit[]
  buildings: LocationNode[]
  floors: LocationNode[]
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <label htmlFor="person-unit" className="text-sm font-medium">
          Dependencia o unidad
        </label>
        <Select id="person-unit" {...register('organizationalUnitId')}>
          <option value="">Selecciona una unidad</option>
          {units
            .filter((unit) => unit.isActive)
            .map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name}
              </option>
            ))}
        </Select>
        {errors.organizationalUnitId ? (
          <p className="text-xs text-destructive">
            {errors.organizationalUnitId.message}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="person-building" className="text-sm font-medium">
          Edificio base
        </label>
        <Select id="person-building" {...register('buildingNodeId')}>
          <option value="">Selecciona un edificio</option>
          {buildings.map((building) => (
            <option key={building.id} value={building.id}>
              {building.name}
            </option>
          ))}
        </Select>
        {errors.buildingNodeId ? (
          <p className="text-xs text-destructive">
            {errors.buildingNodeId.message}
          </p>
        ) : null}
      </div>
      <PersonFloorField register={register} errors={errors} floors={floors} />
    </div>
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

function ScheduleDaysField({
  control,
}: {
  control: Control<PersonnelFormValues>
}) {
  return (
    <Controller
      control={control}
      name="scheduleDays"
      render={({ field, fieldState }) => (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Días laborables</legend>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const inputId = `schedule-day-${day}`
              return (
                <div
                  key={day}
                  className="flex min-h-11 items-center gap-2 rounded-md border px-3"
                >
                  <Checkbox
                    id={inputId}
                    checked={field.value.includes(day)}
                    onChange={(event) => {
                      field.onChange(
                        event.target.checked
                          ? [...field.value, day]
                          : field.value.filter((value) => value !== day),
                      )
                    }}
                  />
                  <label htmlFor={inputId} className="text-sm">
                    {dayLabels[day]}
                  </label>
                </div>
              )
            })}
          </div>
          {fieldState.error ? (
            <p className="text-xs text-destructive">
              {fieldState.error.message}
            </p>
          ) : null}
        </fieldset>
      )}
    />
  )
}

export function PersonScheduleFields({
  register,
  errors,
  control,
}: BasicProps & { control: Control<PersonnelFormValues> }) {
  return (
    <div className="flex flex-col gap-3">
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
      <ScheduleDaysField control={control} />
    </div>
  )
}

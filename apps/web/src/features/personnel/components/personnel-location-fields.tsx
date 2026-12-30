import type { ChangeEvent } from 'react'
import type {
  FieldErrors,
  UseFormGetValues,
  UseFormRegister,
  UseFormSetValue,
} from 'react-hook-form'

import { Select } from '@/components/ui/select'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { flattenTree, treePath } from '@/lib/tree'
import { baseFloorAfterBuildingChange } from '../domain/personnel-form'
import type { PersonnelFormValues } from '../schemas'

type BasicProps = {
  register: UseFormRegister<PersonnelFormValues>
  errors: FieldErrors<PersonnelFormValues>
}

function PersonFloorField({
  register,
  errors,
  floors,
  buildingId,
}: BasicProps & { floors: LocationNode[]; buildingId: string }) {
  const isDisabled = !buildingId || floors.length === 0
  const hint = !buildingId
    ? 'Selecciona primero un edificio.'
    : floors.length === 0
      ? 'Este edificio no tiene pisos disponibles.'
      : null
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="person-floor" className="text-sm font-medium">
        Piso base
      </label>
      <Select
        id="person-floor"
        disabled={isDisabled}
        aria-invalid={Boolean(errors.baseFloorId)}
        {...register('baseFloorId')}
      >
        <option value="">Selecciona un piso</option>
        {floors.map((floor) => (
          <option key={floor.id} value={floor.id}>
            {floor.name}
          </option>
        ))}
      </Select>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {errors.baseFloorId ? (
        <p className="text-xs text-destructive">{errors.baseFloorId.message}</p>
      ) : null}
    </div>
  )
}

function PersonUnitField({
  register,
  errors,
  units,
}: BasicProps & { units: OrganizationalUnit[] }) {
  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <label htmlFor="person-unit" className="text-sm font-medium">
        Dependencia o unidad
      </label>
      <Select id="person-unit" {...register('organizationalUnitId')}>
        <option value="">Selecciona una unidad</option>
        {flattenTree(units)
          .filter((unit) => unit.isActive)
          .map((unit) => (
            <option key={unit.id} value={unit.id}>
              {treePath(units, unit.id)}
            </option>
          ))}
      </Select>
      {errors.organizationalUnitId ? (
        <p className="text-xs text-destructive">
          {errors.organizationalUnitId.message}
        </p>
      ) : null}
    </div>
  )
}

function PersonBuildingField({
  register,
  errors,
  getValues,
  setValue,
  buildings,
}: BasicProps & {
  getValues: UseFormGetValues<PersonnelFormValues>
  setValue: UseFormSetValue<PersonnelFormValues>
  buildings: LocationNode[]
}) {
  const buildingField = register('buildingId')
  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const previousBuildingId = getValues('buildingId')
    buildingField.onChange(event)
    setValue(
      'baseFloorId',
      baseFloorAfterBuildingChange(
        previousBuildingId,
        event.target.value,
        getValues('baseFloorId'),
      ),
      { shouldDirty: true },
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="person-building" className="text-sm font-medium">
        Edificio base
      </label>
      <Select
        id="person-building"
        aria-invalid={Boolean(errors.buildingId)}
        {...buildingField}
        onChange={handleChange}
      >
        <option value="">Selecciona un edificio</option>
        {buildings.map((building) => (
          <option key={building.id} value={building.id}>
            {building.name}
          </option>
        ))}
      </Select>
      {errors.buildingId ? (
        <p className="text-xs text-destructive">{errors.buildingId.message}</p>
      ) : null}
    </div>
  )
}

type LocationFieldsProps = BasicProps & {
  getValues: UseFormGetValues<PersonnelFormValues>
  setValue: UseFormSetValue<PersonnelFormValues>
  units: OrganizationalUnit[]
  buildings: LocationNode[]
  floors: LocationNode[]
}

export function PersonLocationFields({
  register,
  errors,
  getValues,
  setValue,
  units,
  buildings,
  floors,
}: LocationFieldsProps) {
  const buildingId = getValues('buildingId')
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <PersonUnitField register={register} errors={errors} units={units} />
      <PersonBuildingField
        register={register}
        errors={errors}
        getValues={getValues}
        setValue={setValue}
        buildings={buildings}
      />
      <PersonFloorField
        register={register}
        errors={errors}
        floors={floors}
        buildingId={buildingId}
      />
    </div>
  )
}

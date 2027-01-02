import { Select } from '@/components/ui/select'

import {
  buildingFloors,
  type BuildingOption,
  type LocationValue,
} from '../domain/entry-form'

export function EntryLocationFields({
  buildings,
  value,
  onChange,
  idPrefix = 'entry',
}: {
  buildings: BuildingOption[]
  value: LocationValue
  onChange: (value: LocationValue) => void
  idPrefix?: string
}) {
  const building = buildings.find((item) => item.id === value.buildingId)
  const floors = buildingFloors(building, value.floorId)
  function changeBuilding(buildingId: string) {
    const next = buildings.find((item) => item.id === buildingId)
    const nextFloors = buildingFloors(next)
    onChange({ buildingId, floorId: nextFloors[0]?.id ?? '' })
  }
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor={`${idPrefix}-building`} className="font-medium">
          Edificio
        </label>
        <Select
          id={`${idPrefix}-building`}
          className="min-h-11"
          value={value.buildingId}
          onChange={(event) => changeBuilding(event.target.value)}
        >
          {buildings.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor={`${idPrefix}-floor`} className="font-medium">
          Piso
        </label>
        <Select
          id={`${idPrefix}-floor`}
          className="min-h-11"
          value={value.floorId}
          onChange={(event) =>
            onChange({ ...value, floorId: event.target.value })
          }
        >
          {floors.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
      </div>
    </div>
  )
}

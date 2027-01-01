import { Checkbox } from '@/components/ui/checkbox'
import type { Building } from '@/features/structure'
import { useWatch, type Control, type UseFormSetValue } from 'react-hook-form'
import type { FormValues } from './media-type-schema'

function toggleIds(current: string[], ids: string[], selected: boolean) {
  return selected
    ? [...new Set([...current, ...ids])]
    : current.filter((id) => !ids.includes(id))
}

function BuildingScope({
  building,
  floorIds,
  specialAccessIds,
  onFloors,
  onSpecials,
}: {
  building: Building
  floorIds: string[]
  specialAccessIds: string[]
  onFloors: (ids: string[], selected: boolean) => void
  onSpecials: (ids: string[], selected: boolean) => void
}) {
  return (
    <div className="flex flex-col gap-2 pl-6">
      {building.floors.length > 0 ? (
        <DestinationChecks
          label="Pisos que cubre"
          items={building.floors}
          selected={floorIds}
          onChange={onFloors}
        />
      ) : null}
      {building.specialAccesses.length > 0 ? (
        <DestinationChecks
          label="Accesos especiales que cubre"
          items={building.specialAccesses}
          selected={specialAccessIds}
          onChange={onSpecials}
        />
      ) : null}
    </div>
  )
}

function DestinationChecks({
  label,
  items,
  selected,
  onChange,
}: {
  label: string
  items: Array<{ id: string; name: string }>
  selected: string[]
  onChange: (ids: string[], selected: boolean) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <label
            key={item.id}
            className="flex min-h-11 items-center gap-2 text-sm"
          >
            <Checkbox
              checked={selected.includes(item.id)}
              onChange={(event) => onChange([item.id], event.target.checked)}
            />
            {item.name}
          </label>
        ))}
      </div>
    </div>
  )
}

function BuildingScopeItem({
  building,
  selected,
  floorIds,
  specialAccessIds,
  onToggle,
  onFloors,
  onSpecials,
}: {
  building: Building
  selected: boolean
  floorIds: string[]
  specialAccessIds: string[]
  onToggle: (selected: boolean) => void
  onFloors: (ids: string[], selected: boolean) => void
  onSpecials: (ids: string[], selected: boolean) => void
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-2">
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
        <Checkbox
          checked={selected}
          onChange={(event) => onToggle(event.target.checked)}
        />
        {building.name}
      </label>
      {selected ? (
        <BuildingScope
          building={building}
          floorIds={floorIds}
          specialAccessIds={specialAccessIds}
          onFloors={onFloors}
          onSpecials={onSpecials}
        />
      ) : null}
    </div>
  )
}

type ScopeKey = 'buildingIds' | 'floorIds' | 'specialAccessIds'
type ScopeValues = Record<ScopeKey, string[]>

function applyScope(
  setValue: UseFormSetValue<FormValues>,
  values: ScopeValues,
  key: ScopeKey,
  { ids, selected }: { ids: string[]; selected: boolean },
) {
  setValue(key, toggleIds(values[key], ids, selected))
}

function toggleBuilding(
  setValue: UseFormSetValue<FormValues>,
  values: ScopeValues,
  building: Building,
  selected: boolean,
) {
  applyScope(setValue, values, 'buildingIds', {
    ids: [building.id],
    selected,
  })
  applyScope(setValue, values, 'floorIds', {
    ids: building.floors.map((floor) => floor.id),
    selected,
  })
  applyScope(setValue, values, 'specialAccessIds', {
    ids: building.specialAccesses.map((special) => special.id),
    selected,
  })
}

export function ScopeField({
  buildings,
  control,
  setValue,
}: {
  buildings: Building[]
  control: Control<FormValues>
  setValue: UseFormSetValue<FormValues>
}) {
  const buildingIds = useWatch({ control, name: 'buildingIds' })
  const floorIds = useWatch({ control, name: 'floorIds' })
  const specialAccessIds = useWatch({ control, name: 'specialAccessIds' })
  const values = { buildingIds, floorIds, specialAccessIds }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium">
        Marca los edificios donde aplica y, si quieres, limita los pisos o
        accesos especiales.
      </p>
      {buildings.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Aún no hay edificios configurados en Estructura.
        </p>
      ) : (
        buildings.map((building) => (
          <BuildingScopeItem
            key={building.id}
            building={building}
            selected={buildingIds.includes(building.id)}
            floorIds={floorIds}
            specialAccessIds={specialAccessIds}
            onToggle={(value) =>
              toggleBuilding(setValue, values, building, value)
            }
            onFloors={(ids, selected) =>
              applyScope(setValue, values, 'floorIds', { ids, selected })
            }
            onSpecials={(ids, selected) =>
              applyScope(setValue, values, 'specialAccessIds', {
                ids,
                selected,
              })
            }
          />
        ))
      )}
    </div>
  )
}

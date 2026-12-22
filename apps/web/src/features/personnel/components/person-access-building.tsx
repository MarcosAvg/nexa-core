import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  mediaTypesForBuilding,
  selectedCountForBuilding,
  setSelectedIds,
  setTypeFloors,
  type AccessBuilding,
  type FloorSelection,
} from '../domain/person-access'
import type { PersonAccessOptions } from '../schemas'

function countLabel(count: number) {
  if (count === 0) return 'Sin ubicaciones'
  return count === 1 ? '1 ubicación' : `${count} ubicaciones`
}

function GroupToggle({
  label,
  allSelected,
  onToggle,
}: {
  label: string
  allSelected: boolean
  onToggle: () => void
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={
        allSelected
          ? `Quitar todas las ubicaciones en ${label}`
          : `Seleccionar todas las ubicaciones en ${label}`
      }
      className="h-11 px-1.5 text-xs text-primary"
      onClick={onToggle}
    >
      {allSelected ? 'Ninguno' : 'Todos'}
    </Button>
  )
}

function AccessChip({
  label,
  selected,
  onToggle,
}: {
  label: string
  selected: boolean
  onToggle: () => void
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-pressed={selected}
      className="min-h-11 rounded-lg px-2.5 text-xs aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
      onClick={onToggle}
    >
      {label}
    </Button>
  )
}

function FloorGroup({
  building,
  type,
  floors,
  onChange,
}: {
  building: AccessBuilding
  type: PersonAccessOptions['mediaTypes'][number]
  floors: FloorSelection
  onChange: (next: FloorSelection) => void
}) {
  const floorIds = building.floors.map((floor) => floor.id)
  const selected = floors[type.id] ?? []
  const selectedInBuilding = floorIds.filter((id) => selected.includes(id))
  const allSelected = selectedInBuilding.length === floorIds.length
  const label = `${type.name} en ${building.name}`
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {type.name}
        </p>
        <GroupToggle
          label={label}
          allSelected={allSelected}
          onToggle={() =>
            onChange(setTypeFloors(floors, type.id, floorIds, !allSelected))
          }
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {building.floors.map((floor) => {
          const isSelected = selected.includes(floor.id)
          return (
            <AccessChip
              key={floor.id}
              label={floor.name}
              selected={isSelected}
              onToggle={() =>
                onChange(
                  setTypeFloors(floors, type.id, [floor.id], !isSelected),
                )
              }
            />
          )
        })}
      </div>
    </div>
  )
}

function SpecialGroup({
  building,
  specials,
  onChange,
}: {
  building: AccessBuilding
  specials: string[]
  onChange: (next: string[]) => void
}) {
  const ids = building.specialAccesses.map((special) => special.id)
  const selected = ids.filter((id) => specials.includes(id))
  const allSelected = selected.length === ids.length
  const label = `accesos especiales de ${building.name}`
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Accesos especiales
        </p>
        <GroupToggle
          label={label}
          allSelected={allSelected}
          onToggle={() => onChange(setSelectedIds(specials, ids, !allSelected))}
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {building.specialAccesses.map((special) => {
          const isSelected = specials.includes(special.id)
          return (
            <AccessChip
              key={special.id}
              label={special.name}
              selected={isSelected}
              onToggle={() =>
                onChange(setSelectedIds(specials, [special.id], !isSelected))
              }
            />
          )
        })}
      </div>
    </div>
  )
}

export function AccessBuildingChip({
  building,
  isBase,
  isActive,
  count,
  onToggle,
}: {
  building: AccessBuilding
  isBase: boolean
  isActive: boolean
  count: number
  onToggle: () => void
}) {
  const label = `${building.name}${isBase ? ', edificio base' : ''}${
    count > 0 ? `, ${countLabel(count)}` : ''
  }`
  return (
    <Button
      type="button"
      variant={isActive ? 'default' : 'outline'}
      size="sm"
      aria-pressed={isActive}
      aria-label={label}
      className="min-h-11 rounded-lg px-3 text-xs"
      onClick={onToggle}
    >
      <span>
        {building.name}
        {isBase ? ' ★' : ''}
      </span>
      {count > 0 ? <span className="opacity-80">· {count}</span> : null}
    </Button>
  )
}

export function AccessBuildingSelector({
  options,
  buildings,
  baseBuildingId,
  active,
  floors,
  specials,
  onToggle,
}: {
  options: PersonAccessOptions
  buildings: AccessBuilding[]
  baseBuildingId: string
  active: string[]
  floors: FloorSelection
  specials: string[]
  onToggle: (building: AccessBuilding) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-muted-foreground">
        Edificios con acceso
      </p>
      <div className="flex flex-wrap gap-2">
        {buildings.map((building) => (
          <AccessBuildingChip
            key={building.id}
            building={building}
            isBase={building.id === baseBuildingId}
            isActive={active.includes(building.id)}
            count={selectedCountForBuilding(
              building,
              mediaTypesForBuilding(options, building),
              floors,
              specials,
            )}
            onToggle={() => onToggle(building)}
          />
        ))}
      </div>
    </div>
  )
}

type BuildingSectionProps = {
  options: PersonAccessOptions
  building: AccessBuilding
  floors: FloorSelection
  specials: string[]
  isBase: boolean
  onFloorsChange: (next: FloorSelection) => void
  onSpecialsChange: (next: string[]) => void
}

export function AccessBuildingSection({
  options,
  building,
  floors,
  specials,
  isBase,
  onFloorsChange,
  onSpecialsChange,
}: BuildingSectionProps) {
  const mediaTypes = mediaTypesForBuilding(options, building)
  const count = selectedCountForBuilding(building, mediaTypes, floors, specials)
  return (
    <section className="rounded-xl border bg-card p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate text-sm font-semibold">{building.name}</h3>
          {isBase ? <Badge variant="info">Edificio base</Badge> : null}
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">
          {countLabel(count)}
        </span>
      </div>
      <div className="flex flex-col gap-3">
        {mediaTypes.map((type) => (
          <FloorGroup
            key={type.id}
            building={building}
            type={type}
            floors={floors}
            onChange={onFloorsChange}
          />
        ))}
        {building.specialAccesses.length > 0 ? (
          <SpecialGroup
            building={building}
            specials={specials}
            onChange={onSpecialsChange}
          />
        ) : null}
      </div>
    </section>
  )
}

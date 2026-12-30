import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { Button } from '@/components/ui/button'
import { getMediaColor } from '@/lib/media-colors'
import { cn } from '@/lib/utils'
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
      className="h-7 px-1 text-xs font-semibold text-primary [@media(pointer:coarse)]:min-h-11"
      onClick={onToggle}
    >
      {allSelected ? 'Ninguno' : 'Todos'}
    </Button>
  )
}

function AccessChip({
  label,
  selected,
  color,
  onToggle,
}: {
  label: string
  selected: boolean
  color?: string
  onToggle: () => void
}) {
  const selectedClass = color
    ? getMediaColor(color).selected
    : 'aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground'
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-pressed={selected}
      className={cn(
        'rounded-lg px-2.5 text-xs font-semibold [@media(pointer:coarse)]:min-h-11',
        selected ? selectedClass : '',
      )}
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
  const color = getMediaColor(type.color)
  return (
    <div
      className={cn(
        'flex flex-col gap-1.5 rounded-lg border border-border/60 p-2',
        color.subtle,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <MediaTypeLabel name={type.name} color={type.color} variant="badge" />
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
              color={type.color}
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
    <div className="flex flex-col gap-1">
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

function AccessBuildingChip({
  building,
  isBase,
  isActive,
  onToggle,
}: {
  building: AccessBuilding
  isBase: boolean
  isActive: boolean
  onToggle: () => void
}) {
  return (
    <Button
      type="button"
      variant={isActive ? 'default' : 'outline'}
      size="sm"
      aria-pressed={isActive}
      aria-label={`${building.name}${isBase ? ', edificio base' : ''}`}
      className="rounded-lg px-3 text-xs font-semibold [@media(pointer:coarse)]:min-h-11"
      onClick={onToggle}
    >
      {building.name}
      {isBase ? ' ★' : ''}
    </Button>
  )
}

export function AccessBuildingSelector({
  buildings,
  baseBuildingId,
  active,
  onToggle,
}: {
  buildings: AccessBuilding[]
  baseBuildingId: string
  active: string[]
  onToggle: (building: AccessBuilding) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
        Edificios con acceso
      </p>
      <div className="flex flex-wrap gap-1.5">
        {buildings.map((building) => (
          <AccessBuildingChip
            key={building.id}
            building={building}
            isBase={building.id === baseBuildingId}
            isActive={active.includes(building.id)}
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
    <section className="rounded-lg border bg-card p-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <div className="flex min-w-0 items-baseline gap-1.5">
          <h3 className="truncate text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {building.name}
          </h3>
          {isBase ? (
            <span className="shrink-0 text-[10px] font-medium text-info">
              (Edificio base)
            </span>
          ) : null}
        </div>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {countLabel(count)}
        </span>
      </div>
      <div className="flex flex-col gap-2.5">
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

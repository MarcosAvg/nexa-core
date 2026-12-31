import { Button } from '@/components/ui/button'
import {
  mediaTypesForBuilding,
  selectedCountForBuilding,
  type AccessBuilding,
  type FloorSelection,
  type SpecialSelection,
} from '../domain/person-access'
import type { PersonAccessOptions } from '../schemas'
import { TypeGroup } from './person-access-type-group'

function countLabel(count: number) {
  if (count === 0) return 'Sin ubicaciones'
  return count === 1 ? '1 ubicación' : `${count} ubicaciones`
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
  specials: SpecialSelection
  isBase: boolean
  onFloorsChange: (next: FloorSelection) => void
  onSpecialsChange: (next: SpecialSelection) => void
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
          <TypeGroup
            key={type.id}
            building={building}
            type={type}
            floors={floors}
            specials={specials}
            onFloorsChange={onFloorsChange}
            onSpecialsChange={onSpecialsChange}
          />
        ))}
      </div>
    </section>
  )
}

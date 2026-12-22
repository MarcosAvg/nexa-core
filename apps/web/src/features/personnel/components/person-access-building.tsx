import { ChevronRight } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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

function GroupActions({
  label,
  allSelected,
  noneSelected,
  onSelectAll,
  onClear,
}: {
  label: string
  allSelected: boolean
  noneSelected: boolean
  onSelectAll: () => void
  onClear: () => void
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={allSelected}
        aria-label={`Seleccionar todo en ${label}`}
        className="h-11 px-2 text-xs"
        onClick={onSelectAll}
      >
        Todos
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={noneSelected}
        aria-label={`Limpiar selección en ${label}`}
        className="h-11 px-2 text-xs"
        onClick={onClear}
      >
        Limpiar
      </Button>
    </div>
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
      aria-pressed={selected}
      className="min-h-11 rounded-full px-3 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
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
  const label = `${type.name} en ${building.name}`
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{type.name}</p>
        <GroupActions
          label={label}
          allSelected={selectedInBuilding.length === floorIds.length}
          noneSelected={selectedInBuilding.length === 0}
          onSelectAll={() =>
            onChange(setTypeFloors(floors, type.id, floorIds, true))
          }
          onClear={() =>
            onChange(setTypeFloors(floors, type.id, floorIds, false))
          }
        />
      </div>
      <div className="flex flex-wrap gap-2">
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
  const label = `accesos especiales de ${building.name}`
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">Accesos especiales</p>
        <GroupActions
          label={label}
          allSelected={selected.length === ids.length}
          noneSelected={selected.length === 0}
          onSelectAll={() => onChange(setSelectedIds(specials, ids, true))}
          onClear={() => onChange(setSelectedIds(specials, ids, false))}
        />
      </div>
      <div className="flex flex-wrap gap-2">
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

function BuildingHeader({
  building,
  count,
  isBase,
  isExpanded,
  bodyId,
  onToggle,
}: {
  building: AccessBuilding
  count: number
  isBase: boolean
  isExpanded: boolean
  bodyId: string
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      aria-expanded={isExpanded}
      aria-controls={isExpanded ? bodyId : undefined}
      className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      onClick={onToggle}
    >
      <span className="flex min-w-0 items-center gap-2">
        <ChevronRight
          aria-hidden="true"
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform',
            isExpanded && 'rotate-90',
          )}
        />
        <span className="truncate font-medium">{building.name}</span>
        {isBase ? <Badge variant="info">Edificio base</Badge> : null}
      </span>
      <span className="shrink-0 text-xs text-muted-foreground">
        {countLabel(count)}
      </span>
    </button>
  )
}

type BuildingSectionProps = {
  options: PersonAccessOptions
  building: AccessBuilding
  floors: FloorSelection
  specials: string[]
  isBase: boolean
  isExpanded: boolean
  onToggleExpanded: () => void
  onFloorsChange: (next: FloorSelection) => void
  onSpecialsChange: (next: string[]) => void
}

export function AccessBuildingSection({
  options,
  building,
  floors,
  specials,
  isBase,
  isExpanded,
  onToggleExpanded,
  onFloorsChange,
  onSpecialsChange,
}: BuildingSectionProps) {
  const mediaTypes = mediaTypesForBuilding(options, building)
  const count = selectedCountForBuilding(building, mediaTypes, floors, specials)
  const bodyId = `access-building-${building.id}`
  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <BuildingHeader
        building={building}
        count={count}
        isBase={isBase}
        isExpanded={isExpanded}
        bodyId={bodyId}
        onToggle={onToggleExpanded}
      />
      {isExpanded ? (
        <div id={bodyId} className="flex flex-col gap-4 border-t p-4">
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
      ) : null}
    </section>
  )
}

import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { Button } from '@/components/ui/button'
import { getMediaColor } from '@/lib/media-colors'
import { cn } from '@/lib/utils'
import {
  floorsForType,
  setTypeFloors,
  setTypeSpecials,
  specialsForType,
  type AccessBuilding,
  type AccessMediaType,
  type FloorSelection,
  type SpecialSelection,
} from '../domain/person-access'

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

function DestinationRow({
  title,
  items,
  selected,
  color,
  toggleLabel,
  onToggleAll,
  onToggleItem,
}: {
  title: string
  items: Array<{ id: string; name: string }>
  selected: string[]
  color: string
  toggleLabel: string
  onToggleAll: (selected: boolean) => void
  onToggleItem: (id: string, selected: boolean) => void
}) {
  const selectedIds = items
    .map((item) => item.id)
    .filter((id) => selected.includes(id))
  const allSelected = items.length > 0 && selectedIds.length === items.length
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          {title}
        </p>
        <GroupToggle
          label={toggleLabel}
          allSelected={allSelected}
          onToggle={() => onToggleAll(!allSelected)}
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => {
          const isSelected = selected.includes(item.id)
          return (
            <AccessChip
              key={item.id}
              label={item.name}
              selected={isSelected}
              color={color}
              onToggle={() => onToggleItem(item.id, !isSelected)}
            />
          )
        })}
      </div>
    </div>
  )
}

function TypeDestination({
  title,
  items,
  selected,
  color,
  toggleLabel,
  onToggleAll,
  onToggleItem,
}: {
  title: string
  items: Array<{ id: string; name: string }>
  selected: string[]
  color: string
  toggleLabel: string
  onToggleAll: (ids: string[], selected: boolean) => void
  onToggleItem: (id: string, selected: boolean) => void
}) {
  if (items.length === 0) return null
  const ids = items.map((item) => item.id)
  return (
    <DestinationRow
      title={title}
      items={items}
      selected={selected}
      color={color}
      toggleLabel={toggleLabel}
      onToggleAll={(value) => onToggleAll(ids, value)}
      onToggleItem={onToggleItem}
    />
  )
}

export function TypeGroup({
  building,
  type,
  floors,
  specials,
  onFloorsChange,
  onSpecialsChange,
}: {
  building: AccessBuilding
  type: AccessMediaType
  floors: FloorSelection
  specials: SpecialSelection
  onFloorsChange: (next: FloorSelection) => void
  onSpecialsChange: (next: SpecialSelection) => void
}) {
  const color = getMediaColor(type.color)
  const allowedFloors = floorsForType(building, type)
  const allowedSpecials = specialsForType(building, type)
  const label = `${type.name} en ${building.name}`
  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-lg border border-border/60 p-2',
        color.subtle,
      )}
    >
      <MediaTypeLabel name={type.name} color={type.color} variant="badge" />
      <TypeDestination
        title="Pisos"
        items={allowedFloors}
        selected={floors[type.id] ?? []}
        color={type.color}
        toggleLabel={`${label} pisos`}
        onToggleAll={(ids, selected) =>
          onFloorsChange(setTypeFloors(floors, type.id, ids, selected))
        }
        onToggleItem={(id, selected) =>
          onFloorsChange(setTypeFloors(floors, type.id, [id], selected))
        }
      />
      <TypeDestination
        title="Accesos especiales"
        items={allowedSpecials}
        selected={specials[type.id] ?? []}
        color={type.color}
        toggleLabel={`accesos especiales de ${label}`}
        onToggleAll={(ids, selected) =>
          onSpecialsChange(setTypeSpecials(specials, type.id, ids, selected))
        }
        onToggleItem={(id, selected) =>
          onSpecialsChange(setTypeSpecials(specials, type.id, [id], selected))
        }
      />
    </div>
  )
}

import { useState } from 'react'

import { FilterChips, type FilterChip } from '@/components/shared/filter-chips'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Select } from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { buildingOptions } from '@/features/personnel'
import type { LocationNode } from '@/features/structure'
import { useMediaQuery } from '@/lib/use-media-query'
import { mediaStatusLabels } from '../domain/labels'
import type { MediaSearch, MediaType } from '../schemas'

type Option<T extends string> = { value: T; label: string }

function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: Array<Option<T>>
  onChange: (value: T) => void
}) {
  return (
    <Select
      aria-label={label}
      value={value}
      onChange={(event) => {
        const next = options.find(
          (option) => option.value === event.target.value,
        )
        if (next) onChange(next.value)
      }}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Select>
  )
}

const statusOptions: Array<Option<MediaSearch['status']>> = [
  { value: '', label: 'Todos los estados' },
  { value: 'available', label: 'Disponible' },
  { value: 'assigned', label: 'Asignado' },
  { value: 'delivered', label: 'Entregado' },
  { value: 'blocked', label: 'Bloqueado' },
  { value: 'retired', label: 'Baja' },
]

type FieldsProps = {
  query: MediaSearch
  types: MediaType[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<MediaSearch>) => void
}

function StatusField({ query, onUpdate }: FieldsProps) {
  return (
    <FilterSelect
      label="Estado del medio"
      value={query.status}
      options={statusOptions}
      onChange={(value) => onUpdate({ status: value, page: 1 })}
    />
  )
}

function TypeField({ query, types, onUpdate }: FieldsProps) {
  return (
    <FilterSelect
      label="Tipo de medio"
      value={query.mediaTypeId}
      options={[
        { value: '', label: 'Todos los tipos' },
        ...types.map((type) => ({ value: type.id, label: type.name })),
      ]}
      onChange={(value) => onUpdate({ mediaTypeId: value, page: 1 })}
    />
  )
}

function BuildingField({ query, nodes, onUpdate }: FieldsProps) {
  return (
    <FilterSelect
      label="Edificio"
      value={query.buildingNodeId}
      options={[
        { value: '', label: 'Todos los edificios' },
        ...buildingOptions(nodes).map((node) => ({
          value: node.id,
          label: node.name,
        })),
      ]}
      onChange={(value) => onUpdate({ buildingNodeId: value, page: 1 })}
    />
  )
}

const emptyFilters: Partial<MediaSearch> = {
  status: '',
  mediaTypeId: '',
  buildingNodeId: '',
  page: 1,
}

function buildChips(
  query: MediaSearch,
  types: MediaType[],
  nodes: LocationNode[],
  onUpdate: FieldsProps['onUpdate'],
): FilterChip[] {
  const chips: FilterChip[] = []
  if (query.status) {
    chips.push({
      key: 'status',
      label: mediaStatusLabels[query.status] ?? query.status,
      onRemove: () => onUpdate({ status: '', page: 1 }),
    })
  }
  if (query.mediaTypeId) {
    const type = types.find((item) => item.id === query.mediaTypeId)
    chips.push({
      key: 'mediaTypeId',
      label: type?.name ?? 'Tipo',
      onRemove: () => onUpdate({ mediaTypeId: '', page: 1 }),
    })
  }
  if (query.buildingNodeId) {
    const building = buildingOptions(nodes).find(
      (item) => item.id === query.buildingNodeId,
    )
    chips.push({
      key: 'buildingNodeId',
      label: building?.name ?? 'Edificio',
      onRemove: () => onUpdate({ buildingNodeId: '', page: 1 }),
    })
  }
  return chips
}

function DesktopMediaFilters(props: FieldsProps & { chips: FilterChip[] }) {
  const secondaryCount = [
    props.query.mediaTypeId,
    props.query.buildingNodeId,
  ].filter(Boolean).length
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-52">
          <StatusField {...props} />
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" className="min-h-11">
              Más filtros{secondaryCount > 0 ? ` (${secondaryCount})` : ''}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="grid gap-3">
            <TypeField {...props} />
            <BuildingField {...props} />
          </PopoverContent>
        </Popover>
      </div>
      <FilterChips
        items={props.chips}
        removeLabel="Quitar filtro"
        clearLabel="Limpiar filtros"
        onClear={() => props.onUpdate(emptyFilters)}
      />
    </div>
  )
}

function MobileMediaFilters(props: FieldsProps & { chips: FilterChip[] }) {
  const [open, setOpen] = useState(false)
  const clear = () => props.onUpdate(emptyFilters)
  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full justify-start"
        onClick={() => setOpen(true)}
      >
        Filtros{props.chips.length > 0 ? ` (${props.chips.length})` : ''}
      </Button>
      <FilterChips
        items={props.chips}
        removeLabel="Quitar filtro"
        clearLabel="Limpiar filtros"
        onClear={clear}
      />
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          aria-describedby={undefined}
          className="inset-x-4 bottom-[calc(0.5rem+var(--app-safe-bottom))] max-h-[85dvh] overflow-hidden border border-sidebar-border p-0"
        >
          <SheetHeader className="shrink-0">
            <SheetTitle>Filtros de medios</SheetTitle>
          </SheetHeader>
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-4">
            <StatusField {...props} />
            <TypeField {...props} />
            <BuildingField {...props} />
          </div>
          <div className="flex shrink-0 gap-2 border-t px-4 pt-3 pb-[calc(0.75rem+var(--app-safe-bottom))]">
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 flex-1"
              onClick={() => {
                clear()
                setOpen(false)
              }}
            >
              Limpiar
            </Button>
            <Button
              type="button"
              className="min-h-11 flex-1"
              onClick={() => setOpen(false)}
            >
              Aplicar
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

export function MediaFilters(props: FieldsProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const chips = buildChips(
    props.query,
    props.types,
    props.nodes,
    props.onUpdate,
  )
  if (isDesktop) return <DesktopMediaFilters {...props} chips={chips} />
  return <MobileMediaFilters {...props} chips={chips} />
}

import { useState } from 'react'

import { FilterChips, type FilterChip } from '@/components/shared/filter-chips'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { useMediaQuery } from '@/lib/use-media-query'
import { buildMediaChips } from './media-filter-chips'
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

const emptyFilters: Partial<MediaSearch> = {
  status: '',
  mediaTypeId: '',
  buildingId: '',
  search: '',
  organizationalUnitId: '',
  page: 1,
}

type FieldsProps = {
  query: MediaSearch
  types: MediaType[]
  nodes: LocationNode[]
  units: OrganizationalUnit[]
  onUpdate: (patch: Partial<MediaSearch>) => void
}

function SearchField({
  query,
  onUpdate,
  className,
}: {
  query: MediaSearch
  onUpdate: FieldsProps['onUpdate']
  className?: string
}) {
  return (
    <Input
      type="search"
      aria-label="Buscar medios"
      placeholder="Buscar folio o persona…"
      value={query.search}
      className={className}
      onChange={(event) => onUpdate({ search: event.target.value, page: 1 })}
    />
  )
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

function SecondaryFields({
  query,
  types,
  nodes,
  units,
  onUpdate,
}: FieldsProps) {
  return (
    <>
      <FilterSelect
        label="Tipo de medio"
        value={query.mediaTypeId}
        options={[
          { value: '', label: 'Todos los tipos' },
          ...types.map((type) => ({ value: type.id, label: type.name })),
        ]}
        onChange={(value) => onUpdate({ mediaTypeId: value, page: 1 })}
      />
      <FilterSelect
        label="Edificio"
        value={query.buildingId}
        options={[
          { value: '', label: 'Todos los edificios' },
          ...buildingOptions(nodes).map((node) => ({
            value: node.id,
            label: node.name,
          })),
        ]}
        onChange={(value) => onUpdate({ buildingId: value, page: 1 })}
      />
      <FilterSelect
        label="Unidad de la persona asignada"
        value={query.organizationalUnitId}
        options={[
          { value: '', label: 'Todas las unidades' },
          ...units.map((unit) => ({ value: unit.id, label: unit.name })),
        ]}
        onChange={(value) => onUpdate({ organizationalUnitId: value, page: 1 })}
      />
    </>
  )
}

function DesktopMediaFilters(props: FieldsProps & { chips: FilterChip[] }) {
  const secondaryCount = [
    props.query.mediaTypeId,
    props.query.buildingId,
    props.query.organizationalUnitId,
  ].filter(Boolean).length
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <SearchField
          query={props.query}
          onUpdate={props.onUpdate}
          className="min-w-56 flex-1"
        />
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
            <SecondaryFields {...props} />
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

function MobileFilterActions({
  onClear,
  onApply,
}: {
  onClear: () => void
  onApply: () => void
}) {
  return (
    <div className="flex shrink-0 gap-2 border-t px-4 pt-3 pb-[calc(0.75rem+var(--app-safe-bottom))]">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 flex-1"
        onClick={onClear}
      >
        Limpiar
      </Button>
      <Button type="button" className="min-h-11 flex-1" onClick={onApply}>
        Aplicar
      </Button>
    </div>
  )
}

function MobileMediaFilters(props: FieldsProps & { chips: FilterChip[] }) {
  const [open, setOpen] = useState(false)
  const clear = () => props.onUpdate(emptyFilters)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2">
        <SearchField
          query={props.query}
          onUpdate={props.onUpdate}
          className="min-w-0 flex-1"
        />
        <Button
          type="button"
          variant="outline"
          className="min-h-11 shrink-0"
          onClick={() => setOpen(true)}
        >
          Filtros{props.chips.length > 0 ? ` (${props.chips.length})` : ''}
        </Button>
      </div>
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
            <SecondaryFields {...props} />
          </div>
          <MobileFilterActions
            onClear={() => {
              clear()
              setOpen(false)
            }}
            onApply={() => setOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  )
}

export function MediaFilters(props: FieldsProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const chips = buildMediaChips({
    query: props.query,
    types: props.types,
    nodes: props.nodes,
    units: props.units,
    onUpdate: props.onUpdate,
  })
  if (isDesktop) return <DesktopMediaFilters {...props} chips={chips} />
  return <MobileMediaFilters {...props} chips={chips} />
}

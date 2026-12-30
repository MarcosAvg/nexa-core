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
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { flattenTree, treePath } from '@/lib/tree'
import { useMediaQuery } from '@/lib/use-media-query'
import { buildingOptions } from '../domain/personnel-form'
import { emptyPersonnelFilters, personnelFilterChips } from '../domain/filters'
import type { PersonnelSearch } from '../schemas'

type FilterOption<T extends string> = { value: T; label: string }

function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: Array<FilterOption<T>>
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

const statusOptions: Array<
  FilterOption<PersonnelSearch['administrativeStatus']>
> = [
  { value: '', label: 'Todos los estados' },
  { value: 'active', label: 'Activo' },
  { value: 'blocked', label: 'Bloqueado' },
  { value: 'terminated', label: 'Baja' },
]
const situationOptions: Array<
  FilterOption<PersonnelSearch['accessSituation']>
> = [
  { value: '', label: 'Toda situación' },
  { value: 'without_access', label: 'Sin acceso' },
  { value: 'partial', label: 'Parcial' },
  { value: 'complete', label: 'Completo' },
]
const processOptions: Array<FilterOption<PersonnelSearch['inProcess']>> = [
  { value: '', label: 'Proceso: todos' },
  { value: 'true', label: 'En proceso' },
  { value: 'false', label: 'Sin proceso' },
]

function unitOptions(units: OrganizationalUnit[]): Array<FilterOption<string>> {
  return [
    { value: '', label: 'Todas las unidades' },
    ...flattenTree(units).map((unit) => ({
      value: unit.id,
      label: treePath(units, unit.id),
    })),
  ]
}

function buildingFilterOptions(
  nodes: LocationNode[],
): Array<FilterOption<string>> {
  return [
    { value: '', label: 'Todos los edificios' },
    ...buildingOptions(nodes).map((node) => ({
      value: node.id,
      label: node.name,
    })),
  ]
}

type FieldsProps = {
  query: PersonnelSearch
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<PersonnelSearch>) => void
}

function SearchField({
  query,
  onUpdate,
  className,
}: {
  query: PersonnelSearch
  onUpdate: FieldsProps['onUpdate']
  className?: string
}) {
  return (
    <Input
      type="search"
      aria-label="Buscar personal"
      placeholder="Buscar nombre, apellido o empleado…"
      value={query.search}
      className={className}
      onChange={(event) => onUpdate({ search: event.target.value, page: 1 })}
    />
  )
}

function PrimaryFields({ query, onUpdate }: FieldsProps) {
  return (
    <>
      <FilterSelect
        label="Estado administrativo"
        value={query.administrativeStatus}
        options={statusOptions}
        onChange={(value) => onUpdate({ administrativeStatus: value, page: 1 })}
      />
      <FilterSelect
        label="Situación de acceso"
        value={query.accessSituation}
        options={situationOptions}
        onChange={(value) => onUpdate({ accessSituation: value, page: 1 })}
      />
    </>
  )
}

function SecondaryFields({ query, units, nodes, onUpdate }: FieldsProps) {
  return (
    <>
      <FilterSelect
        label="Indicador de proceso"
        value={query.inProcess}
        options={processOptions}
        onChange={(value) => onUpdate({ inProcess: value, page: 1 })}
      />
      <FilterSelect
        label="Unidad organizacional"
        value={query.organizationalUnitId}
        options={unitOptions(units)}
        onChange={(value) => onUpdate({ organizationalUnitId: value, page: 1 })}
      />
      <FilterSelect
        label="Edificio"
        value={query.buildingId}
        options={buildingFilterOptions(nodes)}
        onChange={(value) => onUpdate({ buildingId: value, page: 1 })}
      />
    </>
  )
}

function DesktopFilters(props: FieldsProps & { chips: FilterChip[] }) {
  const { query, onUpdate, chips } = props
  const secondaryCount = [
    query.inProcess,
    query.organizationalUnitId,
    query.buildingId,
  ].filter(Boolean).length
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <SearchField
          query={query}
          onUpdate={onUpdate}
          className="min-w-56 flex-1"
        />
        <div className="grid grid-cols-2 gap-2">
          <PrimaryFields {...props} />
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
        items={chips}
        removeLabel="Quitar filtro"
        clearLabel="Limpiar filtros"
        onClear={() => onUpdate(emptyPersonnelFilters)}
      />
    </div>
  )
}

function FilterSheetFooter({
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

function MobileFilters(props: FieldsProps & { chips: FilterChip[] }) {
  const { query, onUpdate, chips } = props
  const [open, setOpen] = useState(false)
  const clear = () => onUpdate(emptyPersonnelFilters)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2">
        <SearchField
          query={query}
          onUpdate={onUpdate}
          className="min-w-0 flex-1"
        />
        <Button
          type="button"
          variant="outline"
          className="min-h-11 shrink-0"
          onClick={() => setOpen(true)}
        >
          Filtros{chips.length > 0 ? ` (${chips.length})` : ''}
        </Button>
      </div>
      <FilterChips
        items={chips}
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
            <SheetTitle>Filtros de personal</SheetTitle>
          </SheetHeader>
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-4">
            <PrimaryFields {...props} />
            <SecondaryFields {...props} />
          </div>
          <FilterSheetFooter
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

export function PersonnelFilters(props: FieldsProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const chips: FilterChip[] = personnelFilterChips(
    props.query,
    props.units,
    props.nodes,
  ).map((chip) => ({
    key: chip.key,
    label: chip.label,
    onRemove: () => props.onUpdate(chip.patch),
  }))
  if (isDesktop) return <DesktopFilters {...props} chips={chips} />
  return <MobileFilters {...props} chips={chips} />
}

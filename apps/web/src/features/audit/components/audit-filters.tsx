import { useState } from 'react'

import { FilterChips, type FilterChip } from '@/components/shared/filter-chips'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useMediaQuery } from '@/lib/use-media-query'
import type { AuditSearch } from '../schemas'

type FilterKey = Exclude<keyof AuditSearch, 'page'>

const FILTERS: Array<{ key: FilterKey; label: string; type?: string }> = [
  { key: 'entityType', label: 'Tipo de entidad' },
  { key: 'entityId', label: 'ID de entidad' },
  { key: 'actorId', label: 'ID de actor' },
  { key: 'from', label: 'Desde', type: 'date' },
  { key: 'to', label: 'Hasta', type: 'date' },
]

const PRIMARY_KEYS: FilterKey[] = ['entityType', 'actorId']
const SECONDARY_KEYS: FilterKey[] = ['entityId', 'from', 'to']

const emptyFilters: Partial<AuditSearch> = {
  entityType: '',
  entityId: '',
  actorId: '',
  from: '',
  to: '',
  page: 1,
}

type FieldsProps = {
  query: AuditSearch
  onUpdate: (patch: Partial<AuditSearch>) => void
}

function AuditField({
  filter,
  query,
  onUpdate,
}: FieldsProps & { filter: (typeof FILTERS)[number] }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`audit-${filter.key}`} className="text-sm font-medium">
        {filter.label}
      </label>
      <Input
        id={`audit-${filter.key}`}
        type={filter.type ?? 'text'}
        value={query[filter.key]}
        onChange={(event) =>
          onUpdate({ [filter.key]: event.target.value, page: 1 })
        }
      />
    </div>
  )
}

function FilterFields({
  keys,
  query,
  onUpdate,
}: FieldsProps & { keys: FilterKey[] }) {
  return (
    <>
      {keys.map((key) => {
        const filter = FILTERS.find((item) => item.key === key)
        return filter ? (
          <AuditField
            key={key}
            filter={filter}
            query={query}
            onUpdate={onUpdate}
          />
        ) : null
      })}
    </>
  )
}

function buildChips(
  query: AuditSearch,
  onUpdate: FieldsProps['onUpdate'],
): FilterChip[] {
  return FILTERS.filter((filter) => query[filter.key]).map((filter) => ({
    key: filter.key,
    label: `${filter.label}: ${query[filter.key]}`,
    onRemove: () => onUpdate({ [filter.key]: '', page: 1 }),
  }))
}

function DesktopAuditFilters(props: FieldsProps & { chips: FilterChip[] }) {
  const secondaryCount = SECONDARY_KEYS.filter((key) => props.query[key]).length
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <FilterFields keys={PRIMARY_KEYS} {...props} />
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" className="min-h-11">
              Más filtros{secondaryCount > 0 ? ` (${secondaryCount})` : ''}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="grid gap-3 sm:grid-cols-2">
            <FilterFields keys={SECONDARY_KEYS} {...props} />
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

function MobileAuditFilters(props: FieldsProps & { chips: FilterChip[] }) {
  const [open, setOpen] = useState(false)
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
        onClear={() => props.onUpdate(emptyFilters)}
      />
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          aria-describedby={undefined}
          className="inset-x-4 bottom-[calc(0.5rem+var(--app-safe-bottom))] max-h-[85dvh] overflow-hidden border border-sidebar-border p-0"
        >
          <SheetHeader className="shrink-0">
            <SheetTitle>Filtros de auditoría</SheetTitle>
          </SheetHeader>
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-4">
            <FilterFields
              keys={FILTERS.map((filter) => filter.key)}
              query={props.query}
              onUpdate={props.onUpdate}
            />
          </div>
          <div className="flex shrink-0 gap-2 border-t px-4 pt-3 pb-[calc(0.75rem+var(--app-safe-bottom))]">
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 flex-1"
              onClick={() => {
                props.onUpdate(emptyFilters)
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

export const auditHasFilters = (query: AuditSearch): boolean =>
  FILTERS.some((filter) => Boolean(query[filter.key]))

export { emptyFilters as emptyAuditFilters }

export function AuditFilters(props: FieldsProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const chips = buildChips(props.query, props.onUpdate)
  if (isDesktop) return <DesktopAuditFilters {...props} chips={chips} />
  return <MobileAuditFilters {...props} chips={chips} />
}

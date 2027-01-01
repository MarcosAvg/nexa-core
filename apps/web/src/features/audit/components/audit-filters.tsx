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
import { useMediaQuery } from '@/lib/use-media-query'
import { auditEntityLabel } from '../domain/presentation'
import type { AuditOptions, AuditSearch } from '../schemas'

type FieldsProps = {
  query: AuditSearch
  options: AuditOptions | undefined
  onUpdate: (patch: Partial<AuditSearch>) => void
}

const emptyFilters: Partial<AuditSearch> = {
  entityType: '',
  entityId: '',
  actorId: '',
  from: '',
  to: '',
  page: 1,
}

function ModuleField({ query, options, onUpdate }: FieldsProps) {
  const types = options?.entityTypes ?? []
  const list =
    query.entityType && !types.includes(query.entityType)
      ? [...types, query.entityType]
      : types
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="audit-entityType" className="text-sm font-medium">
        Módulo
      </label>
      <Select
        id="audit-entityType"
        value={query.entityType}
        onChange={(event) =>
          onUpdate({ entityType: event.target.value, page: 1 })
        }
      >
        <option value="">Todos los módulos</option>
        {list.map((type) => (
          <option key={type} value={type}>
            {auditEntityLabel(type)}
          </option>
        ))}
      </Select>
    </div>
  )
}

function ActorField({ query, options, onUpdate }: FieldsProps) {
  const actors = options?.actors ?? []
  const hasSelected = actors.some((actor) => actor.id === query.actorId)
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="audit-actorId" className="text-sm font-medium">
        Usuario
      </label>
      <Select
        id="audit-actorId"
        value={query.actorId}
        onChange={(event) => onUpdate({ actorId: event.target.value, page: 1 })}
      >
        <option value="">Todos los usuarios</option>
        {query.actorId && !hasSelected ? (
          <option value={query.actorId}>Usuario seleccionado</option>
        ) : null}
        {actors.map((actor) => (
          <option key={actor.id} value={actor.id}>
            {actor.fullName} · {actor.email}
          </option>
        ))}
      </Select>
    </div>
  )
}

function DateField({
  id,
  label,
  value,
  onUpdate,
}: {
  id: 'from' | 'to'
  label: string
  value: string
  onUpdate: (patch: Partial<AuditSearch>) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`audit-${id}`} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={`audit-${id}`}
        type="date"
        value={value}
        onChange={(event) => onUpdate({ [id]: event.target.value, page: 1 })}
      />
    </div>
  )
}

function DateFields(props: FieldsProps) {
  return (
    <>
      <DateField
        id="from"
        label="Desde"
        value={props.query.from}
        onUpdate={props.onUpdate}
      />
      <DateField
        id="to"
        label="Hasta"
        value={props.query.to}
        onUpdate={props.onUpdate}
      />
    </>
  )
}

function buildChips(
  query: AuditSearch,
  options: AuditOptions | undefined,
  onUpdate: FieldsProps['onUpdate'],
): FilterChip[] {
  const chips: FilterChip[] = []
  if (query.entityType) {
    chips.push({
      key: 'entityType',
      label: `Módulo: ${auditEntityLabel(query.entityType)}`,
      onRemove: () => onUpdate({ entityType: '', page: 1 }),
    })
  }
  if (query.actorId) {
    const actor = options?.actors.find((item) => item.id === query.actorId)
    chips.push({
      key: 'actorId',
      label: `Usuario: ${actor?.fullName ?? 'Seleccionado'}`,
      onRemove: () => onUpdate({ actorId: '', page: 1 }),
    })
  }
  if (query.from) {
    chips.push({
      key: 'from',
      label: `Desde: ${query.from}`,
      onRemove: () => onUpdate({ from: '', page: 1 }),
    })
  }
  if (query.to) {
    chips.push({
      key: 'to',
      label: `Hasta: ${query.to}`,
      onRemove: () => onUpdate({ to: '', page: 1 }),
    })
  }
  return chips
}

function DesktopAuditFilters(props: FieldsProps & { chips: FilterChip[] }) {
  const [open, setOpen] = useState(false)
  const secondaryCount = [props.query.from, props.query.to].filter(
    Boolean,
  ).length
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <ModuleField {...props} />
          <ActorField {...props} />
        </div>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" className="min-h-11">
              Fechas{secondaryCount > 0 ? ` (${secondaryCount})` : ''}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="grid gap-3 sm:grid-cols-2">
            <DateFields {...props} />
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
            <ModuleField {...props} />
            <ActorField {...props} />
            <DateFields {...props} />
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
  Boolean(
    query.entityType ||
    query.entityId ||
    query.actorId ||
    query.from ||
    query.to,
  )

export { emptyFilters as emptyAuditFilters }

export function AuditFilters(props: FieldsProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const chips = buildChips(props.query, props.options, props.onUpdate)
  if (isDesktop) return <DesktopAuditFilters {...props} chips={chips} />
  return <MobileAuditFilters {...props} chips={chips} />
}

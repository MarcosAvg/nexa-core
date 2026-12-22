import { Check, Search } from 'lucide-react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Personnel } from '@/features/personnel'
import { getMediaColor } from '@/lib/media-colors'
import { cn } from '@/lib/utils'
import type { AvailableMediaOption } from '../api/media-api'
import type { MediaType } from '../schemas'
import { requirementsLabel } from './media-form-fields'

export function MediaTypeCards({
  types,
  value,
  onChange,
}: {
  types: MediaType[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Tipo de medio
      </legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {types.map((type) => {
          const selected = value === type.id
          const color = getMediaColor(type.color)
          return (
            <Button
              key={type.id}
              type="button"
              variant="outline"
              aria-pressed={selected}
              className={cn(
                'relative h-auto min-h-20 flex-col items-center justify-center gap-1 rounded-xl border-2 p-3 text-center whitespace-normal',
                selected ? color.soft : color.surface,
                selected && 'ring-2 ring-current ring-offset-1',
              )}
              onClick={() => onChange(selected ? '' : type.id)}
            >
              {selected ? (
                <Check
                  aria-hidden="true"
                  className="absolute top-2 right-2 size-3.5"
                />
              ) : null}
              <span className="text-sm font-semibold">{type.name}</span>
              <span className="text-[11px] font-normal opacity-80">
                {requirementsLabel(type)}
              </span>
            </Button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function FolioSearchInput({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="relative">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label="Buscar o crear folio de medio"
        placeholder="Ingresa folio para buscar o crear…"
        value={value}
        className="pl-9"
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

function AvailableMediaRow({
  item,
  selected,
  onSelect,
}: {
  item: AvailableMediaOption
  selected: boolean
  onSelect: (option: AvailableMediaOption) => void
}) {
  const color = getMediaColor(item.mediaTypeColor)
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={selected}
      className={cn(
        'h-auto min-h-12 w-full justify-between rounded-lg border-2 px-3 py-2 text-left',
        selected ? color.soft : color.surface,
        selected && 'ring-2 ring-current ring-offset-1',
      )}
      onClick={() => onSelect(item)}
    >
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold">
          {item.identifier ?? 'Sin folio'}
        </span>
        <MediaTypeLabel
          name={item.mediaTypeName}
          color={item.mediaTypeColor}
          variant="badge"
        />
      </span>
      <span className="shrink-0 text-xs font-normal text-success">
        Disponible
      </span>
    </Button>
  )
}

export function AvailableMediaResults({
  items,
  total,
  page,
  pageSize,
  loading,
  error,
  selectedId,
  onSelect,
  onPageChange,
}: {
  items: AvailableMediaOption[]
  total: number
  page: number
  pageSize: number
  loading: boolean
  error: unknown
  selectedId: string
  onSelect: (option: AvailableMediaOption) => void
  onPageChange: (page: number) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Disponibles
      </p>
      {error ? <ErrorAlert error={error} /> : null}
      {loading && items.length === 0 ? (
        <p className="text-xs text-muted-foreground">Buscando medios…</p>
      ) : null}
      {!loading && items.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No hay medios disponibles con estos filtros.
        </p>
      ) : null}
      {items.length > 0 ? (
        <div className="flex max-h-52 flex-col gap-1.5 overflow-y-auto pr-1">
          {items.map((item) => (
            <AvailableMediaRow
              key={item.id}
              item={item}
              selected={selectedId === item.id}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}
      {total > pageSize ? (
        <PaginationControls
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={onPageChange}
        />
      ) : null}
    </div>
  )
}

function AccessPreview({
  option,
  person,
}: {
  option: AvailableMediaOption
  person: Personnel
}) {
  const floors = person.floorAccess
    .filter((item) => item.mediaTypeId === option.mediaTypeId)
    .map((item) => `${item.buildingName} · ${item.floorName}`)
  const specials = person.specialAccesses
    .filter((item) => option.typeBuildingIds.includes(item.buildingId))
    .map((item) => item.name)
  const items = [...floors, ...specials]
  if (items.length === 0) {
    return (
      <p className="text-xs text-warning-foreground">
        Este medio no otorgará accesos con el perfil actual.
      </p>
    )
  }
  return (
    <p className="text-xs text-muted-foreground">
      Al entregarse habilitará: {items.join(', ')}.
    </p>
  )
}

export function SelectedMediaCard({
  option,
  person,
}: {
  option: AvailableMediaOption
  person: Personnel
}) {
  const color = getMediaColor(option.mediaTypeColor)
  return (
    <div
      className={cn('flex flex-col gap-2 rounded-xl border p-3', color.surface)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {option.identifier ?? 'Sin folio'}
          </p>
          <MediaTypeLabel
            name={option.mediaTypeName}
            color={option.mediaTypeColor}
            variant="badge"
          />
        </div>
        <Badge variant="success">Seleccionado</Badge>
      </div>
      <AccessPreview option={option} person={person} />
    </div>
  )
}

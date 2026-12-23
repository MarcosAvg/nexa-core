import { ArrowRight, Check, CreditCard, Loader2, Search } from 'lucide-react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { getMediaColor } from '@/lib/media-colors'
import { cn } from '@/lib/utils'
import type { AvailableMediaOption } from '../api/media-api'

export type Destination = 'return' | 'retire'

export type ReplaceableMedia = {
  id: string
  identifier: string | null
  mediaTypeId: string
  mediaTypeName: string
  mediaTypeColor: string
}

function SectionLabel({ children }: { children: string }) {
  return (
    <span className="pl-1 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
      {children}
    </span>
  )
}

export function ReplacementBanner({ media }: { media: ReplaceableMedia }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-warning/30 bg-warning/15 p-3 text-warning-foreground dark:text-warning">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-warning/20">
        <CreditCard aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold tracking-wider uppercase opacity-70">
          Reponiendo
        </p>
        <p className="truncate text-sm font-bold">
          {media.mediaTypeName} · {media.identifier ?? 'Sin folio'}
        </p>
      </div>
      <ArrowRight aria-hidden="true" className="size-4 shrink-0 opacity-50" />
    </div>
  )
}

export function LockedTypeSection({ media }: { media: ReplaceableMedia }) {
  const color = getMediaColor(media.mediaTypeColor)
  return (
    <div className="flex flex-col gap-2">
      <SectionLabel>Tipo de acceso</SectionLabel>
      <div className="grid gap-2 sm:grid-cols-3">
        <div
          className={cn(
            'relative flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 p-3 text-center sm:p-4',
            color.selected,
          )}
        >
          <span className="text-sm font-bold">{media.mediaTypeName}</span>
          <span className="text-[10px] opacity-70">Tipo fijo</span>
          <span
            className={cn(
              'absolute -top-2 -right-2 rounded-full p-0.5 text-white',
              color.dot,
            )}
          >
            <Check aria-hidden="true" className="size-3.5" />
          </span>
        </div>
      </div>
    </div>
  )
}

function DestinationCard({
  selected,
  tone,
  title,
  subtitle,
  onClick,
}: {
  selected: boolean
  tone: 'return' | 'retire'
  title: string
  subtitle: string
  onClick: () => void
}) {
  const retire = tone === 'retire'
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'relative flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 p-3 text-center transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
        retire
          ? selected
            ? 'border-destructive/60 bg-destructive/10 text-destructive shadow-sm'
            : 'border-border bg-card text-muted-foreground hover:border-destructive/40 hover:bg-destructive/5'
          : selected
            ? 'border-success/60 bg-success/10 text-success shadow-sm'
            : 'border-border bg-card text-muted-foreground hover:border-success/40 hover:bg-success/5',
      )}
      onClick={onClick}
    >
      <span className="text-xs font-bold">{title}</span>
      <span className="text-[10px] opacity-70">{subtitle}</span>
      {selected ? (
        <span
          className={cn(
            'absolute -top-2 -right-2 rounded-full p-0.5 text-white',
            retire
              ? 'bg-destructive text-destructive-foreground'
              : 'bg-success text-success-foreground',
          )}
        >
          <Check aria-hidden="true" className="size-3" />
        </span>
      ) : null}
    </button>
  )
}

export function DestinationSection({
  value,
  onChange,
}: {
  value: Destination
  onChange: (value: Destination) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <SectionLabel>Estado del medio anterior</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <DestinationCard
          selected={value === 'retire'}
          tone="retire"
          title="Baja definitiva"
          subtitle="Bloquear (robo/extravío)"
          onClick={() => onChange('retire')}
        />
        <DestinationCard
          selected={value === 'return'}
          tone="return"
          title="Disponible"
          subtitle="Regresar a inventario"
          onClick={() => onChange('return')}
        />
      </div>
    </div>
  )
}

export function ReplacementSearchInput({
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
        aria-label="Folio del medio de reemplazo"
        placeholder="Ingrese folio a buscar…"
        value={value}
        className="h-12 rounded-xl border-2 pl-10 text-base font-semibold"
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

function InventoryRow({
  item,
  selected,
  onSelect,
}: {
  item: AvailableMediaOption
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        selected && 'bg-primary/5',
      )}
      onClick={onSelect}
    >
      <span className="flex min-w-0 items-center gap-2">
        <CreditCard
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
        <span className="truncate text-sm font-bold">
          {item.identifier ?? 'Sin folio'}
        </span>
      </span>
      <Badge variant="success">Disponible</Badge>
    </button>
  )
}

export function ReplacementInventoryList({
  mediaTypeName,
  items,
  total,
  loading,
  error,
  selectedId,
  onSelect,
}: {
  mediaTypeName: string
  items: AvailableMediaOption[]
  total: number
  loading: boolean
  error: unknown
  selectedId: string
  onSelect: (item: AvailableMediaOption) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="px-1 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
        Inventario {mediaTypeName} ({total})
      </p>
      {error ? <ErrorAlert error={error} /> : null}
      {loading && items.length === 0 ? (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          Buscando folio…
        </div>
      ) : null}
      {!loading && items.length === 0 ? (
        <div className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
          No hay medios {mediaTypeName} disponibles en inventario.
        </div>
      ) : null}
      {items.length > 0 ? (
        <div className="max-h-48 overflow-y-auto rounded-xl border bg-card shadow-sm">
          <ul className="divide-y">
            {items.map((item) => (
              <li key={item.id}>
                <InventoryRow
                  item={item}
                  selected={selectedId === item.id}
                  onSelect={() => onSelect(item)}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {total > items.length ? (
        <p className="text-center text-[10px] text-muted-foreground italic">
          Usa el buscador para ver más…
        </p>
      ) : null}
    </div>
  )
}

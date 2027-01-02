import { ErrorAlert } from '@/components/shared/error-alert'
import { Checkbox } from '@/components/ui/checkbox'

export type TicketImportMediaType = { id: string; name: string }

export function TicketImportMediaSelector({
  mediaTypes,
  selectedIds,
  isLoading,
  error,
  disabled,
  onToggle,
}: {
  mediaTypes: TicketImportMediaType[]
  selectedIds: string[]
  isLoading: boolean
  error: Error | null
  disabled: boolean
  onToggle: (id: string) => void
}) {
  if (isLoading) {
    return (
      <p className="text-xs text-muted-foreground">Cargando tipos de medio…</p>
    )
  }
  if (error) return <ErrorAlert error={error} fallback={error.message} />
  if (mediaTypes.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        No hay tipos de medio activos; la plantilla se generará sin columnas de
        acceso.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
      <p className="text-sm font-medium">Tipos de medio a incluir</p>
      <div className="grid gap-1 sm:grid-cols-2">
        {mediaTypes.map((type) => (
          <label
            key={type.id}
            className="flex min-h-11 cursor-pointer items-center gap-2 text-sm lg:min-h-8"
          >
            <Checkbox
              checked={selectedIds.includes(type.id)}
              disabled={disabled}
              onChange={() => onToggle(type.id)}
            />
            {type.name}
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Solo se incluirán las columnas de los tipos seleccionados.
      </p>
    </div>
  )
}

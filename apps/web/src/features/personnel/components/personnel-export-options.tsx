import { Checkbox } from '@/components/ui/checkbox'

export function PersonnelExportOptions({
  mediaTypes,
  selectedIds,
  disabled,
  onToggle,
}: {
  mediaTypes: Array<{ id: string; name: string }>
  selectedIds: string[]
  disabled: boolean
  onToggle: (id: string) => void
}) {
  return (
    <div
      className="flex flex-col gap-1 px-2.5 py-2"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <p className="text-xs font-medium text-muted-foreground">
        Tipos de medio a incluir
      </p>
      {mediaTypes.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No hay tipos de medio activos.
        </p>
      ) : (
        <div className="flex flex-col gap-0.5">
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
      )}
      <p className="text-xs text-muted-foreground">
        Solo se incluirán las columnas de los tipos seleccionados.
      </p>
    </div>
  )
}

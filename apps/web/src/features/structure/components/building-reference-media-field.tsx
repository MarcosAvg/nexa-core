import { useQuery } from '@tanstack/react-query'

import { Checkbox } from '@/components/ui/checkbox'
import { fetchBuildingMediaTypeOptions } from '../api/structure-api'
import type { BuildingMediaTypeOption } from '../schemas'

function ReferenceOptions({
  options,
  value,
  onChange,
}: {
  options: BuildingMediaTypeOption[]
  value: string[]
  onChange: (next: string[]) => void
}) {
  function toggle(id: string, checked: boolean) {
    onChange(
      checked ? [...new Set([...value, id])] : value.filter((v) => v !== id),
    )
  }
  return (
    <div className="flex flex-col gap-1">
      {options.map((option) => {
        const checked = value.includes(option.id)
        return (
          <label
            key={option.id}
            className="flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm"
          >
            <Checkbox
              checked={checked}
              onChange={(event) => toggle(option.id, event.target.checked)}
            />
            {option.name}
          </label>
        )
      })}
    </div>
  )
}

export function BuildingReferenceMediaField({
  buildingId,
  value,
  onChange,
}: {
  buildingId: string
  value: string[]
  onChange: (next: string[]) => void
}) {
  const query = useQuery({
    queryKey: ['structure', 'media-type-options'],
    queryFn: fetchBuildingMediaTypeOptions,
  })
  const options = (query.data ?? []).filter(
    (option) => option.isActive && option.buildingIds.includes(buildingId),
  )
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">
        Medios de referencia para acceso provisional
      </legend>
      <p className="text-xs text-muted-foreground">
        El personal que ingrese sin estos medios quedará registrado en el
        edificio. Los pases temporales se generan para estos mismos medios.
      </p>
      {query.isLoading ? (
        <p className="text-xs text-muted-foreground">Cargando tipos…</p>
      ) : null}
      {query.isError ? (
        <p className="text-xs text-destructive">
          No se pudieron cargar los tipos de medio.
        </p>
      ) : null}
      {!query.isLoading && !query.isError && options.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Este edificio no tiene tipos de medio aplicables. Asígnalo en Medios →
          Tipos de medio para poder elegirlo aquí.
        </p>
      ) : null}
      <ReferenceOptions options={options} value={value} onChange={onChange} />
    </fieldset>
  )
}

import { Select } from '@/components/ui/select'
import type { LocationNode } from '@/features/structure'
import { buildingOptions } from '@/features/personnel'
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

export function MediaFilters({
  query,
  types,
  nodes,
  onUpdate,
}: {
  query: MediaSearch
  types: MediaType[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<MediaSearch>) => void
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <FilterSelect
        label="Estado del medio"
        value={query.status}
        options={statusOptions}
        onChange={(value) => onUpdate({ status: value, page: 1 })}
      />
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
    </div>
  )
}

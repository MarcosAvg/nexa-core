import { FilterToolbar } from '@/components/shared/filter-toolbar'
import {
  MultiSelectFilter,
  type MultiSelectOption,
} from '@/components/shared/multi-select-filter'
import { Input } from '@/components/ui/input'
import { buildingOptions } from '@/features/personnel'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { buildMediaChips } from './media-filter-chips'
import type { MediaSearch, MediaType } from '../schemas'

const statusOptions: MultiSelectOption<MediaSearch['status'][number]>[] = [
  { value: 'available', label: 'Disponible' },
  { value: 'assigned', label: 'Asignado' },
  { value: 'delivered', label: 'Entregado' },
  { value: 'blocked', label: 'Bloqueado' },
  { value: 'retired', label: 'Baja' },
]

const emptyFilters: Partial<MediaSearch> = {
  status: [],
  mediaTypeId: [],
  buildingId: [],
  search: '',
  organizationalUnitId: [],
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

function FilterFields({ query, types, nodes, units, onUpdate }: FieldsProps) {
  return (
    <>
      <MultiSelectFilter
        label="Estado del medio"
        placeholder="Estado"
        values={query.status}
        options={statusOptions}
        onChange={(status) => onUpdate({ status, page: 1 })}
      />
      <MultiSelectFilter
        label="Tipo de medio"
        placeholder="Tipo"
        values={query.mediaTypeId}
        options={types.map((type) => ({ value: type.id, label: type.name }))}
        onChange={(mediaTypeId) => onUpdate({ mediaTypeId, page: 1 })}
      />
      <MultiSelectFilter
        label="Edificio"
        placeholder="Edificio"
        values={query.buildingId}
        options={buildingOptions(nodes).map((node) => ({
          value: node.id,
          label: node.name,
        }))}
        onChange={(buildingId) => onUpdate({ buildingId, page: 1 })}
      />
      <MultiSelectFilter
        label="Unidad de la persona asignada"
        placeholder="Unidad"
        values={query.organizationalUnitId}
        options={units.map((unit) => ({ value: unit.id, label: unit.name }))}
        onChange={(organizationalUnitId) =>
          onUpdate({ organizationalUnitId, page: 1 })
        }
      />
    </>
  )
}

export function MediaFilters(props: FieldsProps) {
  const chips = buildMediaChips({
    query: props.query,
    types: props.types,
    nodes: props.nodes,
    units: props.units,
    onUpdate: props.onUpdate,
  })
  return (
    <FilterToolbar
      title="Filtros de medios"
      search={
        <SearchField
          query={props.query}
          onUpdate={props.onUpdate}
          className="w-full"
        />
      }
      fields={<FilterFields {...props} />}
      fieldsClassName="grid-cols-4"
      chips={chips}
      onClear={() => props.onUpdate(emptyFilters)}
    />
  )
}

import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { buildingOptions } from '../domain/personnel-form'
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
    ...units.map((unit) => ({ value: unit.id, label: unit.name })),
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

export function PersonnelFilters({
  query,
  units,
  nodes,
  onUpdate,
}: {
  query: PersonnelSearch
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<PersonnelSearch>) => void
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Input
        type="search"
        aria-label="Buscar personal"
        placeholder="Buscar nombre, apellido o empleado…"
        value={query.search}
        onChange={(event) => onUpdate({ search: event.target.value, page: 1 })}
      />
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
        value={query.buildingNodeId}
        options={buildingFilterOptions(nodes)}
        onChange={(value) => onUpdate({ buildingNodeId: value, page: 1 })}
      />
    </div>
  )
}

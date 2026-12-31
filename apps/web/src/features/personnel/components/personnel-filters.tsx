import type { FilterChip } from '@/components/shared/filter-chips'
import { FilterToolbar } from '@/components/shared/filter-toolbar'
import {
  MultiSelectFilter,
  type MultiSelectOption,
} from '@/components/shared/multi-select-filter'
import { Input } from '@/components/ui/input'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { flattenTree, treePath } from '@/lib/tree'
import { buildingOptions, floorsForBuilding } from '../domain/personnel-form'
import { emptyPersonnelFilters, personnelFilterChips } from '../domain/filters'
import type { PersonnelSearch } from '../schemas'

const statusOptions: MultiSelectOption<
  PersonnelSearch['administrativeStatus'][number]
>[] = [
  { value: 'active', label: 'Activo' },
  { value: 'blocked', label: 'Bloqueado' },
  { value: 'terminated', label: 'Baja' },
]

const situationOptions: MultiSelectOption<
  PersonnelSearch['accessSituation'][number]
>[] = [
  { value: 'without_access', label: 'Sin acceso' },
  { value: 'partial', label: 'Parcial' },
  { value: 'complete', label: 'Completo' },
]

const processOptions: MultiSelectOption<
  PersonnelSearch['inProcess'][number]
>[] = [
  { value: 'true', label: 'En proceso' },
  { value: 'false', label: 'Sin proceso' },
]

function unitOptions(units: OrganizationalUnit[]): MultiSelectOption[] {
  return flattenTree(units).map((unit) => ({
    value: unit.id,
    label: treePath(units, unit.id),
  }))
}

function buildingSelectOptions(nodes: LocationNode[]): MultiSelectOption[] {
  return buildingOptions(nodes).map((node) => ({
    value: node.id,
    label: node.name,
  }))
}

function floorSelectOptions(
  nodes: LocationNode[],
  buildingIds: string[],
): MultiSelectOption[] {
  const seen = new Map<string, string>()
  for (const buildingId of buildingIds) {
    for (const floor of floorsForBuilding(nodes, buildingId)) {
      seen.set(floor.id, floor.name)
    }
  }
  return [...seen].map(([value, label]) => ({ value, label }))
}

type FieldsProps = {
  query: PersonnelSearch
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  mediaTypes: Array<{ id: string; name: string }>
  onUpdate: (patch: Partial<PersonnelSearch>) => void
}

function SearchField({
  query,
  onUpdate,
  className,
}: {
  query: PersonnelSearch
  onUpdate: FieldsProps['onUpdate']
  className?: string
}) {
  return (
    <Input
      type="search"
      aria-label="Buscar personal"
      placeholder="Buscar persona o empleado…"
      value={query.search}
      className={className}
      onChange={(event) => onUpdate({ search: event.target.value, page: 1 })}
    />
  )
}

function StateFields({ query, onUpdate }: FieldsProps) {
  return (
    <>
      <MultiSelectFilter
        label="Estado administrativo"
        placeholder="Estado"
        values={query.administrativeStatus}
        options={statusOptions}
        onChange={(administrativeStatus) =>
          onUpdate({ administrativeStatus, page: 1 })
        }
      />
      <MultiSelectFilter
        label="Situación de acceso"
        placeholder="Situación"
        values={query.accessSituation}
        options={situationOptions}
        onChange={(accessSituation) => onUpdate({ accessSituation, page: 1 })}
      />
      <MultiSelectFilter
        label="Indicador de proceso"
        placeholder="Proceso"
        values={query.inProcess}
        options={processOptions}
        onChange={(inProcess) => onUpdate({ inProcess, page: 1 })}
      />
    </>
  )
}

function ScopeFields(props: FieldsProps) {
  const { query, units, nodes, mediaTypes, onUpdate } = props
  const floors = floorSelectOptions(nodes, query.buildingId)
  return (
    <>
      <MultiSelectFilter
        label="Unidad organizacional"
        placeholder="Unidad"
        values={query.organizationalUnitId}
        options={unitOptions(units)}
        onChange={(organizationalUnitId) =>
          onUpdate({ organizationalUnitId, page: 1 })
        }
      />
      <MultiSelectFilter
        label="Edificio"
        placeholder="Edificio"
        values={query.buildingId}
        options={buildingSelectOptions(nodes)}
        onChange={(buildingId) => {
          const allowed = new Set(
            floorSelectOptions(nodes, buildingId).map((item) => item.value),
          )
          onUpdate({
            buildingId,
            baseFloorId: query.baseFloorId.filter((id) => allowed.has(id)),
            page: 1,
          })
        }}
      />
      <MultiSelectFilter
        label="Piso base"
        placeholder="Piso"
        values={query.baseFloorId}
        options={floors}
        disabled={query.buildingId.length === 0}
        onChange={(baseFloorId) => onUpdate({ baseFloorId, page: 1 })}
      />
      <MultiSelectFilter
        label="Tipo de medio asignado"
        placeholder="Tipo"
        values={query.mediaTypeId}
        options={mediaTypes.map((type) => ({
          value: type.id,
          label: type.name,
        }))}
        onChange={(mediaTypeId) => onUpdate({ mediaTypeId, page: 1 })}
      />
    </>
  )
}

function FilterFields(props: FieldsProps) {
  return (
    <>
      <StateFields {...props} />
      <ScopeFields {...props} />
    </>
  )
}

export function PersonnelFilters(props: FieldsProps) {
  const chips: FilterChip[] = personnelFilterChips(
    props.query,
    props.units,
    props.nodes,
    props.mediaTypes,
  ).map((chip) => ({
    key: chip.key,
    label: chip.label,
    onRemove: () => props.onUpdate(chip.patch),
  }))
  return (
    <FilterToolbar
      title="Filtros de personal"
      search={
        <SearchField
          query={props.query}
          onUpdate={props.onUpdate}
          className="w-full"
        />
      }
      fields={<FilterFields {...props} />}
      fieldsClassName="grid-cols-4 xl:grid-cols-7"
      chips={chips}
      onClear={() => props.onUpdate(emptyPersonnelFilters)}
    />
  )
}

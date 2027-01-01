import type { FilterChip } from '@/components/shared/filter-chips'
import { FilterToolbar } from '@/components/shared/filter-toolbar'
import {
  MultiSelectFilter,
  type MultiSelectOption,
} from '@/components/shared/multi-select-filter'
import { Input } from '@/components/ui/input'
import { assignmentOriginLabels } from '@/features/media'
import { buildingOptions, floorsForBuilding } from '@/features/personnel'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import {
  pendingDeliveryActionLabels,
  type PendingDeliveryAction,
} from '../domain/pending-deliveries'
import type { DeliverySearch } from '../schemas'

export const emptyDeliveryFilters: Partial<DeliverySearch> = {
  page: 1,
  search: '',
  mediaTypeId: [],
  origin: [],
  step: [],
  organizationalUnitId: [],
  buildingId: [],
  baseFloorId: [],
}

function valueChips<T extends string>(
  key: string,
  values: T[],
  labelFor: (value: string) => string,
  update: (next: T[]) => void,
): FilterChip[] {
  return values.map((value) => ({
    key: `${key}:${value}`,
    label: labelFor(value),
    onRemove: () => update(values.filter((item) => item !== value)),
  }))
}

function floorOptions(
  nodes: LocationNode[],
  buildingIds: string[],
): MultiSelectOption[] {
  const floors = new Map<string, string>()
  for (const buildingId of buildingIds) {
    for (const floor of floorsForBuilding(nodes, buildingId)) {
      floors.set(floor.id, floor.name)
    }
  }
  return [...floors].map(([value, label]) => ({ value, label }))
}

function stepChips(
  query: DeliverySearch,
  onUpdate: (patch: Partial<DeliverySearch>) => void,
): FilterChip[] {
  return valueChips(
    'step',
    query.step,
    (value) =>
      pendingDeliveryActionLabels[value as PendingDeliveryAction] ?? value,
    (step) => onUpdate({ step, page: 1 }),
  )
}

function DeliveryChips({
  query,
  types,
  units,
  nodes,
  onUpdate,
}: {
  query: DeliverySearch
  types: Array<{ id: string; name: string }>
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<DeliverySearch>) => void
}): FilterChip[] {
  const originLabels: Record<string, string> = assignmentOriginLabels
  return [
    ...(query.search
      ? [
          {
            key: 'search',
            label: `“${query.search}”`,
            onRemove: () => onUpdate({ search: '', page: 1 }),
          },
        ]
      : []),
    ...valueChips(
      'origin',
      query.origin,
      (value) => originLabels[value] ?? value,
      (origin) => onUpdate({ origin, page: 1 }),
    ),
    ...stepChips(query, onUpdate),
    ...valueChips(
      'mediaTypeId',
      query.mediaTypeId,
      (value) => types.find((type) => type.id === value)?.name ?? 'Tipo',
      (mediaTypeId) => onUpdate({ mediaTypeId, page: 1 }),
    ),
    ...valueChips(
      'organizationalUnitId',
      query.organizationalUnitId,
      (value) => units.find((unit) => unit.id === value)?.name ?? 'Unidad',
      (organizationalUnitId) => onUpdate({ organizationalUnitId, page: 1 }),
    ),
    ...valueChips(
      'buildingId',
      query.buildingId,
      (value) =>
        buildingOptions(nodes).find((node) => node.id === value)?.name ??
        'Edificio',
      (buildingId) => onUpdate({ buildingId, page: 1 }),
    ),
    ...valueChips(
      'baseFloorId',
      query.baseFloorId,
      (value) => nodes.find((node) => node.id === value)?.name ?? 'Piso',
      (baseFloorId) => onUpdate({ baseFloorId, page: 1 }),
    ),
  ]
}

function DeliveryCoreFields({
  query,
  types,
  onUpdate,
}: {
  query: DeliverySearch
  types: Array<{ id: string; name: string }>
  onUpdate: (patch: Partial<DeliverySearch>) => void
}) {
  const originOptions: MultiSelectOption<DeliverySearch['origin'][number]>[] = [
    { value: 'assignment', label: assignmentOriginLabels.assignment ?? '' },
    { value: 'replacement', label: assignmentOriginLabels.replacement ?? '' },
  ]
  const stepOptions: MultiSelectOption<DeliverySearch['step'][number]>[] = [
    { value: 'program', label: pendingDeliveryActionLabels.program },
    { value: 'responsiva', label: pendingDeliveryActionLabels.responsiva },
    { value: 'deliver', label: pendingDeliveryActionLabels.deliver },
  ]
  return (
    <>
      <MultiSelectFilter
        label="Siguiente paso"
        placeholder="Paso"
        values={query.step}
        options={stepOptions}
        onChange={(step) => onUpdate({ step, page: 1 })}
      />
      <MultiSelectFilter
        label="Tipo de movimiento"
        placeholder="Movimiento"
        values={query.origin}
        options={originOptions}
        onChange={(origin) => onUpdate({ origin, page: 1 })}
      />
      <MultiSelectFilter
        label="Tipo de medio"
        placeholder="Tipo"
        values={query.mediaTypeId}
        options={types.map((type) => ({ value: type.id, label: type.name }))}
        onChange={(mediaTypeId) => onUpdate({ mediaTypeId, page: 1 })}
      />
    </>
  )
}

function DeliveryTargetFields({
  query,
  units,
  nodes,
  onUpdate,
}: {
  query: DeliverySearch
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<DeliverySearch>) => void
}) {
  const floors = floorOptions(nodes, query.buildingId)
  return (
    <>
      <MultiSelectFilter
        label="Unidad organizacional"
        placeholder="Unidad"
        values={query.organizationalUnitId}
        options={units.map((unit) => ({ value: unit.id, label: unit.name }))}
        onChange={(organizationalUnitId) =>
          onUpdate({ organizationalUnitId, page: 1 })
        }
      />
      <MultiSelectFilter
        label="Edificio"
        placeholder="Edificio"
        values={query.buildingId}
        options={buildingOptions(nodes).map((node) => ({
          value: node.id,
          label: node.name,
        }))}
        onChange={(buildingId) => {
          const allowed = new Set(
            floorOptions(nodes, buildingId).map((item) => item.value),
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
    </>
  )
}

export function PendingDeliveryFilters({
  query,
  types,
  units,
  nodes,
  onUpdate,
}: {
  query: DeliverySearch
  types: Array<{ id: string; name: string }>
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<DeliverySearch>) => void
}) {
  const chips = DeliveryChips({ query, types, units, nodes, onUpdate })
  return (
    <FilterToolbar
      title="Filtros de por entregar"
      search={
        <Input
          type="search"
          aria-label="Buscar personas o folios pendientes"
          placeholder="Buscar persona o folio…"
          value={query.search}
          className="w-full"
          onChange={(event) =>
            onUpdate({ search: event.target.value, page: 1 })
          }
        />
      }
      fields={
        <>
          <DeliveryCoreFields query={query} types={types} onUpdate={onUpdate} />
          <DeliveryTargetFields
            query={query}
            units={units}
            nodes={nodes}
            onUpdate={onUpdate}
          />
        </>
      }
      fieldsClassName="grid-cols-3 xl:grid-cols-6"
      chips={chips}
      onClear={() => onUpdate(emptyDeliveryFilters)}
    />
  )
}

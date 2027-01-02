import type { FilterChip } from '@/components/shared/filter-chips'
import { FilterToolbar } from '@/components/shared/filter-toolbar'
import {
  MultiSelectFilter,
  type MultiSelectOption,
} from '@/components/shared/multi-select-filter'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { buildingOptions, floorsForBuilding } from '@/features/personnel'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { ticketStatusLabels, ticketTypeLabels } from '../domain/labels'
import { TICKET_STATUSES, TICKET_TYPES } from '../domain/ticket-rules'
import type { TicketSearch } from '../schemas'

export const emptyTicketFilters: Partial<TicketSearch> = {
  status: [],
  type: [],
  attending: '',
  requested: '',
  search: '',
  organizationalUnitId: [],
  buildingId: [],
  baseFloorId: [],
  page: 1,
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

function requestedChip(
  search: TicketSearch,
  onUpdate: (patch: Partial<TicketSearch>) => void,
): FilterChip[] {
  if (!search.requested) return []
  return [
    {
      key: 'requested',
      label: 'Solicitados por mí',
      onRemove: () => onUpdate({ requested: '', page: 1 }),
    },
  ]
}

function ticketChips(
  search: TicketSearch,
  units: OrganizationalUnit[],
  nodes: LocationNode[],
  onUpdate: (patch: Partial<TicketSearch>) => void,
): FilterChip[] {
  return [
    ...(search.search
      ? [
          {
            key: 'search',
            label: `“${search.search}”`,
            onRemove: () => onUpdate({ search: '', page: 1 }),
          },
        ]
      : []),
    ...valueChips(
      'status',
      search.status,
      (value) => ticketStatusLabels[value] ?? value,
      (status) => onUpdate({ status, page: 1 }),
    ),
    ...valueChips(
      'type',
      search.type,
      (value) => ticketTypeLabels[value] ?? value,
      (type) => onUpdate({ type, page: 1 }),
    ),
    ...(search.attending
      ? [
          {
            key: 'attending',
            label: 'En atención por mí',
            onRemove: () => onUpdate({ attending: '', page: 1 }),
          },
        ]
      : []),
    ...requestedChip(search, onUpdate),
    ...valueChips(
      'organizationalUnitId',
      search.organizationalUnitId,
      (value) => units.find((unit) => unit.id === value)?.name ?? 'Unidad',
      (organizationalUnitId) => onUpdate({ organizationalUnitId, page: 1 }),
    ),
    ...valueChips(
      'buildingId',
      search.buildingId,
      (value) =>
        buildingOptions(nodes).find((node) => node.id === value)?.name ??
        'Edificio',
      (buildingId) => onUpdate({ buildingId, page: 1 }),
    ),
    ...valueChips(
      'baseFloorId',
      search.baseFloorId,
      (value) => nodes.find((node) => node.id === value)?.name ?? 'Piso',
      (baseFloorId) => onUpdate({ baseFloorId, page: 1 }),
    ),
  ]
}

function TicketCoreFields({
  query,
  onUpdate,
}: {
  query: TicketSearch
  onUpdate: (patch: Partial<TicketSearch>) => void
}) {
  return (
    <>
      <MultiSelectFilter
        label="Estado del tiquet"
        placeholder="Estado"
        values={query.status}
        options={TICKET_STATUSES.map((status) => ({
          value: status,
          label: ticketStatusLabels[status] ?? status,
        }))}
        onChange={(status) => onUpdate({ status, page: 1 })}
      />
      <MultiSelectFilter
        label="Tipo de tiquet"
        placeholder="Tipo"
        values={query.type}
        options={TICKET_TYPES.map((type) => ({
          value: type,
          label: ticketTypeLabels[type] ?? type,
        }))}
        onChange={(type) => onUpdate({ type, page: 1 })}
      />
      <Select
        aria-label="Responsable"
        value={query.attending}
        onChange={(event) =>
          onUpdate({
            attending: event.target.value as TicketSearch['attending'],
            page: 1,
          })
        }
      >
        <option value="">Cualquiera</option>
        <option value="me">En atención por mí</option>
      </Select>
      <Select
        aria-label="Solicitante"
        value={query.requested}
        onChange={(event) =>
          onUpdate({
            requested: event.target.value as TicketSearch['requested'],
            page: 1,
          })
        }
      >
        <option value="">Cualquier solicitante</option>
        <option value="me">Solicitados por mí</option>
      </Select>
    </>
  )
}

function TicketTargetFields({
  query,
  units,
  nodes,
  onUpdate,
}: {
  query: TicketSearch
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<TicketSearch>) => void
}) {
  const floors = floorOptions(nodes, query.buildingId)
  return (
    <>
      <MultiSelectFilter
        label="Unidad de la persona objetivo"
        placeholder="Unidad"
        values={query.organizationalUnitId}
        options={units.map((unit) => ({ value: unit.id, label: unit.name }))}
        onChange={(organizationalUnitId) =>
          onUpdate({ organizationalUnitId, page: 1 })
        }
      />
      <MultiSelectFilter
        label="Edificio de la persona objetivo"
        placeholder="Edificio"
        values={query.buildingId}
        options={buildingOptions(nodes).map((node) => ({
          value: node.id,
          label: node.name,
        }))}
        onChange={(buildingId) => {
          const allowed = new Set(
            floorOptions(nodes, buildingId).map((floor) => floor.value),
          )
          onUpdate({
            buildingId,
            baseFloorId: query.baseFloorId.filter((id) => allowed.has(id)),
            page: 1,
          })
        }}
      />
      <MultiSelectFilter
        label="Piso base de la persona objetivo"
        placeholder="Piso"
        values={query.baseFloorId}
        options={floors}
        disabled={query.buildingId.length === 0}
        onChange={(baseFloorId) => onUpdate({ baseFloorId, page: 1 })}
      />
    </>
  )
}

export function TicketsFilters({
  query,
  units,
  nodes,
  onUpdate,
}: {
  query: TicketSearch
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<TicketSearch>) => void
}) {
  const chips = ticketChips(query, units, nodes, onUpdate)
  return (
    <FilterToolbar
      title="Filtros de tiquets"
      search={
        <Input
          type="search"
          aria-label="Buscar tiquets"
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
          <TicketCoreFields query={query} onUpdate={onUpdate} />
          <TicketTargetFields
            query={query}
            units={units}
            nodes={nodes}
            onUpdate={onUpdate}
          />
        </>
      }
      fieldsClassName="grid-cols-3 xl:grid-cols-6"
      chips={chips}
      onClear={() => onUpdate(emptyTicketFilters)}
    />
  )
}

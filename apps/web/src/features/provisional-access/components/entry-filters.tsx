import { useQuery } from '@tanstack/react-query'

import { MultiSelectFilter } from '@/components/shared/multi-select-filter'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { fetchOrganizationalUnits } from '@/features/structure'
import { structureKeys } from '@/lib/query-keys'

import { PROVISIONAL_STATUS_OPTIONS } from '../domain/status'
import type { ProvisionalOptions, ProvisionalSearch } from '../schemas'

const EMPTY_PROVISIONAL_FILTERS: Partial<ProvisionalSearch> = {
  page: 1,
  from: '',
  to: '',
  search: '',
  buildingId: [],
  reasonId: [],
  status: [],
  organizationalUnitId: [],
  personId: '',
}

function hasProvisionalFilters(query: ProvisionalSearch): boolean {
  return Boolean(
    query.from ||
    query.to ||
    query.search ||
    query.personId ||
    query.buildingId.length ||
    query.reasonId.length ||
    query.status.length ||
    query.organizationalUnitId.length,
  )
}

function SearchDateRow({
  query,
  onUpdate,
}: {
  query: ProvisionalSearch
  onUpdate: (patch: Partial<ProvisionalSearch>) => void
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <Input
        type="search"
        aria-label="Buscar por persona o número de empleado"
        placeholder="Buscar persona o # empleado"
        className="min-h-11"
        value={query.search}
        onChange={(event) => onUpdate({ search: event.target.value, page: 1 })}
      />
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <label htmlFor="provisional-from">Desde</label>
        <Input
          id="provisional-from"
          type="date"
          className="min-h-11"
          value={query.from}
          onChange={(event) => onUpdate({ from: event.target.value, page: 1 })}
        />
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <label htmlFor="provisional-to">Hasta</label>
        <Input
          id="provisional-to"
          type="date"
          className="min-h-11"
          value={query.to}
          onChange={(event) => onUpdate({ to: event.target.value, page: 1 })}
        />
      </div>
      <MultiSelectFilter
        label="Estado al registrar"
        placeholder="Estado"
        values={query.status}
        options={PROVISIONAL_STATUS_OPTIONS}
        onChange={(status) => onUpdate({ status, page: 1 })}
      />
    </div>
  )
}

function DimensionRow({
  query,
  options,
  units,
  onUpdate,
}: {
  query: ProvisionalSearch
  options: ProvisionalOptions
  units: Array<{ id: string; name: string }>
  onUpdate: (patch: Partial<ProvisionalSearch>) => void
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <MultiSelectFilter
        label="Edificio"
        placeholder="Edificio"
        values={query.buildingId}
        options={options.buildings.map((b) => ({ value: b.id, label: b.name }))}
        onChange={(buildingId) => onUpdate({ buildingId, page: 1 })}
      />
      <MultiSelectFilter
        label="Motivo"
        placeholder="Motivo"
        values={query.reasonId}
        options={options.reasons.map((r) => ({ value: r.id, label: r.name }))}
        onChange={(reasonId) => onUpdate({ reasonId, page: 1 })}
      />
      <MultiSelectFilter
        label="Unidad organizacional"
        placeholder="Unidad"
        values={query.organizationalUnitId}
        options={units.map((u) => ({ value: u.id, label: u.name }))}
        onChange={(organizationalUnitId) =>
          onUpdate({ organizationalUnitId, page: 1 })
        }
      />
    </div>
  )
}

export function EntryFilters({
  query,
  options,
  onUpdate,
}: {
  query: ProvisionalSearch
  options: ProvisionalOptions
  onUpdate: (patch: Partial<ProvisionalSearch>) => void
}) {
  const units = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
  })
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-3">
      <SearchDateRow query={query} onUpdate={onUpdate} />
      <DimensionRow
        query={query}
        options={options}
        units={units.data ?? []}
        onUpdate={onUpdate}
      />
      {hasProvisionalFilters(query) ? (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={() => onUpdate(EMPTY_PROVISIONAL_FILTERS)}
          >
            Limpiar filtros
          </Button>
        </div>
      ) : null}
    </div>
  )
}

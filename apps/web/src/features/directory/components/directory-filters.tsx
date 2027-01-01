import { FilterToolbar } from '@/components/shared/filter-toolbar'
import { MultiSelectFilter } from '@/components/shared/multi-select-filter'
import { Input } from '@/components/ui/input'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'

import {
  directoryBuildingOptions,
  directoryFilterChips,
  directoryUnitOptions,
  emptyDirectoryFilters,
} from '../domain/filters'
import type { DirectorySearch } from '../schemas'

export function DirectoryFilters({
  query,
  units,
  nodes,
  onUpdate,
}: {
  query: DirectorySearch
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<DirectorySearch>) => void
}) {
  const chips = directoryFilterChips(query, units, nodes).map((chip) => ({
    key: chip.key,
    label: chip.label,
    onRemove: () => onUpdate(chip.patch),
  }))
  return (
    <FilterToolbar
      title="Filtros del directorio"
      search={
        <Input
          type="search"
          aria-label="Buscar en el directorio"
          placeholder="Buscar nombre, correo o teléfono…"
          value={query.search}
          onChange={(event) =>
            onUpdate({ search: event.target.value, page: 1 })
          }
        />
      }
      fields={
        <>
          <MultiSelectFilter
            label="Unidad organizacional"
            placeholder="Unidad"
            values={query.organizationalUnitId}
            options={directoryUnitOptions(units)}
            onChange={(organizationalUnitId) =>
              onUpdate({ organizationalUnitId, page: 1 })
            }
          />
          <MultiSelectFilter
            label="Edificio"
            placeholder="Edificio"
            values={query.buildingId}
            options={directoryBuildingOptions(nodes)}
            onChange={(buildingId) => onUpdate({ buildingId, page: 1 })}
          />
        </>
      }
      fieldsClassName="grid-cols-2"
      chips={chips}
      onClear={() => onUpdate(emptyDirectoryFilters)}
    />
  )
}

import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Input } from '@/components/ui/input'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
  type LocationNode,
  type OrganizationalUnit,
} from '@/features/structure'
import { structureKeys } from '@/lib/query-keys'
import { filterTreeOptions, flattenTree, type ScopeNode } from '@/lib/tree'
import type { ScopeEntry } from '../schemas'
import { ScopeOptionList } from './scope-option-list'

const semanticLabels: Record<string, string> = {
  building: 'Edificio',
  floor: 'Piso',
  special_access: 'Acceso especial',
  other_area: 'Área',
}

function locationNodes(nodes: LocationNode[]): ScopeNode[] {
  return nodes
    .filter((node) => node.semanticKind === 'building')
    .map((node) => ({
      id: node.id,
      parentId: null,
      name: node.name,
      sortOrder: node.sortOrder,
      detail: semanticLabels.building,
    }))
}

function orgUnits(units: OrganizationalUnit[]): ScopeNode[] {
  return units.map((unit) => ({
    id: unit.id,
    parentId: unit.parentId,
    name: unit.name,
    sortOrder: unit.sortOrder,
  }))
}

function useScopeOptions() {
  const nodesQuery = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
  })
  const unitsQuery = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
  })
  const locationOptions = useMemo(
    () => flattenTree(locationNodes(nodesQuery.data ?? [])),
    [nodesQuery.data],
  )
  const orgOptions = useMemo(
    () => flattenTree(orgUnits(unitsQuery.data ?? [])),
    [unitsQuery.data],
  )
  return {
    locationOptions,
    orgOptions,
    error: nodesQuery.error ?? unitsQuery.error,
  }
}

export function ScopeSelector({
  entries,
  onChange,
}: {
  entries: ScopeEntry[]
  onChange: (entries: ScopeEntry[]) => void
}) {
  const [search, setSearch] = useState('')
  const { locationOptions, orgOptions, error } = useScopeOptions()
  const selectedLocations = new Set(
    entries
      .filter((entry) => entry.kind === 'location')
      .map((entry) => entry.id),
  )
  const selectedOrgUnits = new Set(
    entries
      .filter((entry) => entry.kind === 'organizational')
      .map((entry) => entry.id),
  )
  const toggle = (kind: ScopeEntry['kind'], id: string, checked: boolean) => {
    const remaining = entries.filter(
      (entry) => !(entry.kind === kind && entry.id === id),
    )
    onChange(checked ? [...remaining, { kind, id }] : remaining)
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? <ErrorAlert error={error} /> : null}
      <Input
        aria-label="Buscar edificio o unidad"
        placeholder="Buscar edificio o unidad…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <ScopeOptionList
          title="Edificios"
          options={filterTreeOptions(locationOptions, search)}
          selected={selectedLocations}
          kind="location"
          onToggle={toggle}
        />
        <ScopeOptionList
          title="Unidades organizacionales"
          options={filterTreeOptions(orgOptions, search)}
          selected={selectedOrgUnits}
          kind="organizational"
          onToggle={toggle}
        />
      </div>
    </div>
  )
}

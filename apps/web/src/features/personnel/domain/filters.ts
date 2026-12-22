import type { LocationNode, OrganizationalUnit } from '@/features/structure'

import type { PersonnelSearch } from '../schemas'
import { accessSituationLabels, administrativeStatusLabels } from './labels'
import { buildingOptions } from './personnel-form'

export type PersonnelFilterChip = {
  key: string
  label: string
  patch: Partial<PersonnelSearch>
}

export const emptyPersonnelFilters: Partial<PersonnelSearch> = {
  page: 1,
  search: '',
  administrativeStatus: '',
  accessSituation: '',
  inProcess: '',
  organizationalUnitId: '',
  buildingNodeId: '',
}

export function hasPersonnelFilters(query: PersonnelSearch): boolean {
  return Boolean(
    query.search ||
    query.administrativeStatus ||
    query.accessSituation ||
    query.inProcess ||
    query.organizationalUnitId ||
    query.buildingNodeId,
  )
}

function basicFilterChips(query: PersonnelSearch): PersonnelFilterChip[] {
  const chips: PersonnelFilterChip[] = []
  if (query.search) {
    chips.push({
      key: 'search',
      label: `“${query.search}”`,
      patch: { search: '', page: 1 },
    })
  }
  if (query.administrativeStatus) {
    chips.push({
      key: 'administrativeStatus',
      label:
        administrativeStatusLabels[query.administrativeStatus] ??
        query.administrativeStatus,
      patch: { administrativeStatus: '', page: 1 },
    })
  }
  if (query.accessSituation) {
    chips.push({
      key: 'accessSituation',
      label:
        accessSituationLabels[query.accessSituation] ?? query.accessSituation,
      patch: { accessSituation: '', page: 1 },
    })
  }
  if (query.inProcess) {
    chips.push({
      key: 'inProcess',
      label: query.inProcess === 'true' ? 'En proceso' : 'Sin proceso',
      patch: { inProcess: '', page: 1 },
    })
  }
  return chips
}

function scopeFilterChips(
  query: PersonnelSearch,
  units: OrganizationalUnit[],
  nodes: LocationNode[],
): PersonnelFilterChip[] {
  const chips: PersonnelFilterChip[] = []
  if (query.organizationalUnitId) {
    const unit = units.find((item) => item.id === query.organizationalUnitId)
    chips.push({
      key: 'organizationalUnitId',
      label: unit?.name ?? 'Unidad',
      patch: { organizationalUnitId: '', page: 1 },
    })
  }
  if (query.buildingNodeId) {
    const building = buildingOptions(nodes).find(
      (item) => item.id === query.buildingNodeId,
    )
    chips.push({
      key: 'buildingNodeId',
      label: building?.name ?? 'Edificio',
      patch: { buildingNodeId: '', page: 1 },
    })
  }
  return chips
}

export function personnelFilterChips(
  query: PersonnelSearch,
  units: OrganizationalUnit[],
  nodes: LocationNode[],
): PersonnelFilterChip[] {
  return [...basicFilterChips(query), ...scopeFilterChips(query, units, nodes)]
}

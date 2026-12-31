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
  administrativeStatus: [],
  accessSituation: [],
  inProcess: [],
  organizationalUnitId: [],
  buildingId: [],
  baseFloorId: [],
  mediaTypeId: [],
}

export function hasPersonnelFilters(query: PersonnelSearch): boolean {
  return Boolean(
    query.search ||
    query.administrativeStatus.length ||
    query.accessSituation.length ||
    query.inProcess.length ||
    query.organizationalUnitId.length ||
    query.buildingId.length ||
    query.baseFloorId.length ||
    query.mediaTypeId.length,
  )
}

function searchChip(query: PersonnelSearch): PersonnelFilterChip[] {
  if (!query.search) return []
  return [
    {
      key: 'search',
      label: `“${query.search}”`,
      patch: { search: '', page: 1 },
    },
  ]
}

function valueChips<T extends string>(
  key: string,
  values: T[],
  labelFor: (value: string) => string,
  update: (next: T[]) => Partial<PersonnelSearch>,
): PersonnelFilterChip[] {
  return values.map((value) => ({
    key: `${key}:${value}`,
    label: labelFor(value),
    patch: update(values.filter((item) => item !== value)),
  }))
}

function stateChips(query: PersonnelSearch): PersonnelFilterChip[] {
  return [
    ...searchChip(query),
    ...valueChips(
      'administrativeStatus',
      query.administrativeStatus,
      (value) => administrativeStatusLabels[value] ?? value,
      (administrativeStatus) => ({ administrativeStatus, page: 1 }),
    ),
    ...valueChips(
      'accessSituation',
      query.accessSituation,
      (value) => accessSituationLabels[value] ?? value,
      (accessSituation) => ({ accessSituation, page: 1 }),
    ),
    ...valueChips(
      'inProcess',
      query.inProcess,
      (value) => (value === 'true' ? 'En proceso' : 'Sin proceso'),
      (inProcess) => ({ inProcess, page: 1 }),
    ),
  ]
}

function scopeChips(
  query: PersonnelSearch,
  units: OrganizationalUnit[],
  nodes: LocationNode[],
  mediaTypes: Array<{ id: string; name: string }>,
): PersonnelFilterChip[] {
  const buildings = buildingOptions(nodes)
  const floors = new Map(
    nodes
      .filter((node) => node.semanticKind === 'floor')
      .map((node) => [node.id, node.name]),
  )
  const types = new Map(mediaTypes.map((type) => [type.id, type.name]))
  const unitsById = new Map(units.map((unit) => [unit.id, unit.name]))
  return [
    ...valueChips(
      'organizationalUnitId',
      query.organizationalUnitId,
      (value) => unitsById.get(value) ?? 'Unidad',
      (organizationalUnitId) => ({ organizationalUnitId, page: 1 }),
    ),
    ...valueChips(
      'buildingId',
      query.buildingId,
      (value) =>
        buildings.find((node) => node.id === value)?.name ?? 'Edificio',
      (buildingId) => ({ buildingId, page: 1 }),
    ),
    ...valueChips(
      'baseFloorId',
      query.baseFloorId,
      (value) => floors.get(value) ?? 'Piso',
      (baseFloorId) => ({ baseFloorId, page: 1 }),
    ),
    ...valueChips(
      'mediaTypeId',
      query.mediaTypeId,
      (value) => types.get(value) ?? 'Tipo de medio',
      (mediaTypeId) => ({ mediaTypeId, page: 1 }),
    ),
  ]
}

export function personnelFilterChips(
  query: PersonnelSearch,
  units: OrganizationalUnit[],
  nodes: LocationNode[],
  mediaTypes: Array<{ id: string; name: string }> = [],
): PersonnelFilterChip[] {
  return [...stateChips(query), ...scopeChips(query, units, nodes, mediaTypes)]
}

import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { flattenTree, treePath } from '@/lib/tree'

import type { DirectorySearch } from '../schemas'

export type DirectoryFilterChip = {
  key: string
  label: string
  patch: Partial<DirectorySearch>
}

export const emptyDirectoryFilters: Partial<DirectorySearch> = {
  page: 1,
  search: '',
  organizationalUnitId: [],
  buildingId: [],
}

export function hasDirectoryFilters(query: DirectorySearch): boolean {
  return Boolean(
    query.search ||
    query.organizationalUnitId.length ||
    query.buildingId.length,
  )
}

export function directoryUnitOptions(
  units: OrganizationalUnit[],
): Array<{ value: string; label: string }> {
  return flattenTree(units)
    .filter((unit) => unit.isActive)
    .map((unit) => ({ value: unit.id, label: treePath(units, unit.id) }))
}

export function directoryBuildingOptions(
  nodes: LocationNode[],
): Array<{ value: string; label: string }> {
  return nodes
    .filter((node) => node.semanticKind === 'building' && node.isActive)
    .map((node) => ({ value: node.id, label: node.name }))
}

export function directoryFilterChips(
  query: DirectorySearch,
  units: OrganizationalUnit[],
  nodes: LocationNode[],
): DirectoryFilterChip[] {
  const unitLabels = new Map(
    directoryUnitOptions(units).map((option) => [option.value, option.label]),
  )
  const buildingLabels = new Map(
    directoryBuildingOptions(nodes).map((option) => [
      option.value,
      option.label,
    ]),
  )
  const chips: DirectoryFilterChip[] = []
  if (query.search) {
    chips.push({
      key: 'search',
      label: `“${query.search}”`,
      patch: { search: '', page: 1 },
    })
  }
  for (const value of query.organizationalUnitId) {
    chips.push({
      key: `organizationalUnitId:${value}`,
      label: unitLabels.get(value) ?? 'Unidad',
      patch: {
        organizationalUnitId: query.organizationalUnitId.filter(
          (item) => item !== value,
        ),
        page: 1,
      },
    })
  }
  for (const value of query.buildingId) {
    chips.push({
      key: `buildingId:${value}`,
      label: buildingLabels.get(value) ?? 'Edificio',
      patch: {
        buildingId: query.buildingId.filter((item) => item !== value),
        page: 1,
      },
    })
  }
  return chips
}

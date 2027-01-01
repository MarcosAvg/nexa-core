import { describe, expect, it } from 'vitest'

import type { LocationNode, OrganizationalUnit } from '@/features/structure'

import type { DirectorySearch } from '../schemas'
import {
  directoryBuildingOptions,
  directoryFilterChips,
  directoryUnitOptions,
  emptyDirectoryFilters,
  hasDirectoryFilters,
} from './filters'

const units: OrganizationalUnit[] = [
  { id: 'root', parentId: null, name: 'Dirección', isActive: true },
  {
    id: 'child',
    parentId: 'root',
    name: 'Operaciones',
    isActive: true,
  },
  {
    id: 'inactive',
    parentId: 'root',
    name: 'Inactiva',
    isActive: false,
  },
]

const nodes: LocationNode[] = [
  {
    id: 'building-1',
    parentId: null,
    nodeTypeId: 'type-building',
    semanticKind: 'building',
    name: 'Edificio Central',
    hasAccessControl: false,
    isActive: true,
  },
  {
    id: 'building-2',
    parentId: null,
    nodeTypeId: 'type-building',
    semanticKind: 'building',
    name: 'Edificio Inactivo',
    hasAccessControl: false,
    isActive: false,
  },
  {
    id: 'floor-1',
    parentId: 'building-1',
    nodeTypeId: 'type-floor',
    semanticKind: 'floor',
    name: 'Piso 1',
    hasAccessControl: true,
    isActive: true,
  },
]

const query: DirectorySearch = {
  page: 1,
  search: '',
  organizationalUnitId: [],
  buildingId: [],
}

describe('filtros del directorio', () => {
  it('detecta filtros activos', () => {
    expect(hasDirectoryFilters(query)).toBe(false)
    expect(hasDirectoryFilters({ ...query, search: 'ana' })).toBe(true)
    expect(
      hasDirectoryFilters({ ...query, organizationalUnitId: ['child'] }),
    ).toBe(true)
    expect(hasDirectoryFilters({ ...query, buildingId: ['building-1'] })).toBe(
      true,
    )
    expect(emptyDirectoryFilters).toEqual({
      page: 1,
      search: '',
      organizationalUnitId: [],
      buildingId: [],
    })
  })

  it('arma opciones de unidad y edificio activos', () => {
    expect(directoryUnitOptions(units)).toEqual([
      { value: 'root', label: 'Dirección' },
      { value: 'child', label: 'Dirección › Operaciones' },
    ])
    expect(directoryBuildingOptions(nodes)).toEqual([
      { value: 'building-1', label: 'Edificio Central' },
    ])
  })

  it('arma chips con patches que limpian cada filtro', () => {
    const chips = directoryFilterChips(
      {
        ...query,
        search: 'ana',
        organizationalUnitId: ['child'],
        buildingId: ['building-1'],
      },
      units,
      nodes,
    )
    expect(chips.map((chip) => chip.label)).toEqual([
      '“ana”',
      'Dirección › Operaciones',
      'Edificio Central',
    ])
    expect(chips[0]?.patch).toEqual({ search: '', page: 1 })
    expect(chips[1]?.patch).toEqual({
      organizationalUnitId: [],
      page: 1,
    })
    expect(chips[2]?.patch).toEqual({ buildingId: [], page: 1 })
  })
})

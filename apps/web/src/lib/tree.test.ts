import { describe, expect, it } from 'vitest'

import {
  filterTreeOptions,
  flattenTree,
  nodeTrail,
  subtreeIds,
  treePath,
} from './tree'

const nodes = [
  { id: 'b', parentId: null, name: 'Edificio B' },
  { id: 'a', parentId: null, name: 'Edificio A' },
  { id: 'a2', parentId: 'a', name: 'Piso 2' },
  { id: 'a1', parentId: 'a', name: 'Piso 1' },
]

describe('opciones de alcance', () => {
  it('ordena el árbol por nombre y calcula profundidad', () => {
    const flat = flattenTree(nodes)
    expect(flat.map((node) => node.id)).toEqual(['a', 'a1', 'a2', 'b'])
    expect(flat.find((node) => node.id === 'a')?.depth).toBe(0)
    expect(flat.find((node) => node.id === 'a1')?.depth).toBe(1)
  })

  it('conserva ancestros al filtrar por búsqueda', () => {
    const flat = flattenTree(nodes)
    const filtered = filterTreeOptions(flat, 'piso 2')
    expect(filtered.map((node) => node.id)).toEqual(['a', 'a2'])
  })

  it('respeta el orden manual antes que el alfabético', () => {
    const ordered = [
      { id: 'b', parentId: null, name: 'Edificio B', sortOrder: 0 },
      { id: 'a', parentId: null, name: 'Edificio A', sortOrder: null },
      { id: 'c', parentId: null, name: 'Edificio C', sortOrder: 1 },
    ]
    expect(flattenTree(ordered).map((node) => node.id)).toEqual(['b', 'c', 'a'])
  })

  it('calcula ruta y subárbol de una unidad', () => {
    expect(treePath(nodes, 'a1')).toBe('Edificio A › Piso 1')
    expect(nodeTrail(nodes, 'a2').map((node) => node.id)).toEqual(['a', 'a2'])
    expect([...subtreeIds(nodes, 'a')].sort()).toEqual(['a', 'a1', 'a2'])
  })
})

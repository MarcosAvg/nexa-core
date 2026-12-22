import { describe, expect, it } from 'vitest'

import { filterTreeOptions, flattenTree } from './scope-options'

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
})

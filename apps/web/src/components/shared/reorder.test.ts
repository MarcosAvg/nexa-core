import { describe, expect, it } from 'vitest'

import { moveIds, stepIds } from './reorder'

describe('orden manual', () => {
  it('mueve un elemento sobre otro según la dirección', () => {
    expect(moveIds(['a', 'b', 'c'], 'a', 'c')).toEqual(['b', 'c', 'a'])
    expect(moveIds(['a', 'b', 'c'], 'c', 'a')).toEqual(['c', 'a', 'b'])
    expect(moveIds(['a', 'b'], 'a', 'a')).toBeNull()
    expect(moveIds(['a', 'b'], 'x', 'a')).toBeNull()
  })

  it('desplaza un elemento una posición sin salir de la lista', () => {
    expect(stepIds(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c'])
    expect(stepIds(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b'])
    expect(stepIds(['a', 'b'], 'a', -1)).toBeNull()
    expect(stepIds(['a', 'b'], 'b', 1)).toBeNull()
  })
})

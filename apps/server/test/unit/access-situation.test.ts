import { describe, expect, it } from 'vitest'

import { calculateAccessSituation } from '../../src/personnel/access-situation.js'

describe('situación de acceso', () => {
  it('marca sin acceso cuando no hay nodos accesibles', () => {
    expect(calculateAccessSituation(['floor-1'], [])).toBe('without_access')
    expect(calculateAccessSituation([], [])).toBe('without_access')
  })

  it('marca parcial cuando faltan pisos requeridos', () => {
    expect(calculateAccessSituation(['floor-1', 'floor-2'], ['floor-1'])).toBe(
      'partial',
    )
  })

  it('marca completo al cubrir los pisos requeridos o si no hay requeridos', () => {
    expect(
      calculateAccessSituation(['floor-1', 'floor-2'], ['floor-1', 'floor-2']),
    ).toBe('complete')
    expect(calculateAccessSituation([], ['building-1'])).toBe('complete')
  })
})

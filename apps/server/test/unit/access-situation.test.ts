import { describe, expect, it } from 'vitest'

import { calculateAccessSituation } from '../../src/personnel/access-situation.js'

describe('situación de acceso', () => {
  it('marca sin acceso sin accesos autorizados o sin efectivos', () => {
    expect(calculateAccessSituation([], [])).toBe('without_access')
    expect(calculateAccessSituation([], ['building-1'])).toBe('without_access')
    expect(calculateAccessSituation(['floor-1'], [])).toBe('without_access')
  })

  it('marca parcial cuando faltan accesos autorizados', () => {
    expect(calculateAccessSituation(['floor-1', 'floor-2'], ['floor-1'])).toBe(
      'partial',
    )
  })

  it('marca completo al cubrir todos los accesos autorizados', () => {
    expect(
      calculateAccessSituation(['floor-1', 'floor-2'], ['floor-1', 'floor-2']),
    ).toBe('complete')
    expect(
      calculateAccessSituation(['building-1'], ['building-1', 'floor-1']),
    ).toBe('complete')
  })
})

import { describe, expect, it } from 'vitest'

import { coveragePercent } from './coverage'

describe('cobertura de medios', () => {
  it('calcula el porcentaje de personas listas sobre las que requieren el tipo', () => {
    expect(coveragePercent(1, 4)).toBe(25)
    expect(coveragePercent(4, 4)).toBe(100)
  })

  it('no muestra porcentaje cuando nadie requiere el tipo', () => {
    expect(coveragePercent(0, 0)).toBeNull()
  })
})

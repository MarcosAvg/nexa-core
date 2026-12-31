import { describe, expect, it } from 'vitest'

import { dashboardSearchSchema } from '../schemas'

describe('filtros del tablero', () => {
  it('acepta una búsqueda vacía sin parámetros', () => {
    expect(dashboardSearchSchema.parse({})).toEqual({})
  })

  it('conserva filtros válidos y descarta valores inválidos', () => {
    const parsed = dashboardSearchSchema.parse({
      pStatus: 'active',
      pAccess: 'inventado',
      pBuilding: 'no-es-uuid',
      tAge: 'over_7d',
    })
    expect(parsed.pStatus).toBe('active')
    expect(parsed.tAge).toBe('over_7d')
    expect(parsed.pAccess).toBeUndefined()
    expect(parsed.pBuilding).toBeUndefined()
  })
})

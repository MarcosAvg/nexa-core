import { describe, expect, it } from 'vitest'

import { directoryFilterParams } from './directory-api'

describe('parámetros de consulta del directorio', () => {
  it('serializa búsqueda y listas sin paginación', () => {
    const params = directoryFilterParams({
      search: 'ana',
      organizationalUnitId: ['u1', 'u2'],
      buildingId: ['b1'],
    })
    expect(params.get('search')).toBe('ana')
    expect(params.get('organizationalUnitId')).toBe('u1,u2')
    expect(params.get('buildingId')).toBe('b1')
    expect(params.has('page')).toBe(false)
  })

  it('omite filtros vacíos', () => {
    const params = directoryFilterParams({
      search: '',
      organizationalUnitId: [],
      buildingId: [],
    })
    expect(params.toString()).toBe('')
  })
})

import { describe, expect, it } from 'vitest'

import { dashboardLinks } from './dashboard'

describe('enlaces del panel', () => {
  it('muestra solo los módulos permitidos por capacidades', () => {
    const keys = (can: Parameters<typeof dashboardLinks>[0]) =>
      dashboardLinks(can).map((link) => link.key)
    expect(keys((capability) => capability === 'personnel.view')).toEqual([
      'personnel',
    ])
    expect(keys(() => false)).toEqual([])
    expect(keys(() => true)).toEqual([
      'personnel',
      'media',
      'tickets',
      'structure',
      'audit',
      'users',
      'roles',
    ])
  })
})

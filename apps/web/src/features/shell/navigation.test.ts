import { describe, expect, it } from 'vitest'

import { visibleNavItems } from './navigation'

describe('navegación por capacidades', () => {
  it('oculta los módulos sin capacidad y los que no tiene el usuario', () => {
    const items = visibleNavItems(
      (capability) => capability === 'personnel.view',
    )
    const labels = items.map((item) => item.label)
    expect(labels).toContain('Inicio')
    expect(labels).toContain('Personal')
    expect(labels).toContain('Notificaciones')
    expect(labels).not.toContain('Roles')
  })
})

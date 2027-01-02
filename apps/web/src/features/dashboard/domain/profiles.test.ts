import { describe, expect, it } from 'vitest'

import { dashboardDescription, resolveDashboardProfile } from './profiles'

describe('perfiles del tablero', () => {
  it('asigna operación de tiquets a quien atiende', () => {
    expect(
      resolveDashboardProfile([
        'tickets.view',
        'tickets.attend',
        'personnel.view',
        'media.view',
      ]),
    ).toBe('tickets_attendant')
  })

  it('asigna solicitante a quien crea o consulta sin atender', () => {
    expect(
      resolveDashboardProfile([
        'personnel.view',
        'media.view',
        'tickets.view',
        'tickets.create',
      ]),
    ).toBe('requester')
  })

  it('asigna acceso provisional antes que personal y medios', () => {
    expect(
      resolveDashboardProfile([
        'provisional_access.view',
        'personnel.view',
        'media.view',
      ]),
    ).toBe('provisional')
  })

  it('asigna gestión de personal o medios y resumen general', () => {
    expect(resolveDashboardProfile(['personnel.manage'])).toBe(
      'personnel_media',
    )
    expect(
      resolveDashboardProfile(['personnel.view', 'media.view', 'tickets.view']),
    ).toBe('overview')
  })

  it('describe el alcance global o limitado', () => {
    expect(dashboardDescription('overview', true)).toContain('la instancia')
    expect(dashboardDescription('requester', false)).toContain('tu alcance')
  })
})

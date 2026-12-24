import { describe, expect, it } from 'vitest'

import { nextDeliveryAction } from './pending-deliveries'

describe('entregas pendientes', () => {
  it('prioriza programar cuando el tipo lo requiere y falta programación', () => {
    expect(
      nextDeliveryAction({
        requiresProgramming: true,
        requiresResponsiva: true,
        programmedAt: null,
      }),
    ).toBe('program')
  })

  it('solicita responsiva cuando ya está programado y el tipo la requiere', () => {
    expect(
      nextDeliveryAction({
        requiresProgramming: true,
        requiresResponsiva: true,
        programmedAt: '2026-01-01T10:00:00.000Z',
      }),
    ).toBe('responsiva')
  })

  it('entrega directo cuando no requiere responsiva', () => {
    expect(
      nextDeliveryAction({
        requiresProgramming: false,
        requiresResponsiva: false,
        programmedAt: null,
      }),
    ).toBe('deliver')
  })
})

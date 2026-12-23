import { describe, expect, it } from 'vitest'

import {
  canCancelTicket,
  defaultOutcome,
  targetKindForType,
  ticketRequiredCapability,
} from './ticket-rules'

describe('reglas de tiquets', () => {
  it('clasifica el destino requerido según el tipo de tiquet', () => {
    expect(targetKindForType('creation')).toBe('creation')
    expect(targetKindForType('modification')).toBe('person')
    expect(targetKindForType('termination')).toBe('person')
    expect(targetKindForType('block')).toBe('person')
    expect(targetKindForType('failure_report')).toBe('media')
    expect(targetKindForType('replacement')).toBe('person')
  })

  it('propone resultado inicial por tipo', () => {
    expect(defaultOutcome('creation')).toBe('created')
    expect(defaultOutcome('termination')).toBe('terminated')
    expect(defaultOutcome('failure_report')).toBe('repaired')
  })

  it('solo permite cancelar al solicitante mientras el tiquet sigue activo', () => {
    expect(canCancelTicket('open', 'user-1', 'user-1')).toBe(true)
    expect(canCancelTicket('paused', 'user-1', 'user-1')).toBe(true)
    expect(canCancelTicket('open', 'user-1', 'user-2')).toBe(false)
    expect(canCancelTicket('resolved', 'user-1', 'user-1')).toBe(false)
  })
})

it('asigna la capacidad de módulo según el tipo de tiquet', () => {
  expect(ticketRequiredCapability('creation')).toBe('personnel.manage')
  expect(ticketRequiredCapability('modification')).toBe('personnel.manage')
  expect(ticketRequiredCapability('termination')).toBe('personnel.manage')
  expect(ticketRequiredCapability('block')).toBe('personnel.manage')
  expect(ticketRequiredCapability('failure_report')).toBe('media.manage')
  expect(ticketRequiredCapability('replacement')).toBe('media.manage')
})

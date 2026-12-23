import { describe, expect, it } from 'vitest'

import {
  canCancelTicket,
  defaultOutcome,
  targetKindForType,
} from './ticket-rules'

describe('reglas de tiquetes', () => {
  it('clasifica el destino requerido según el tipo de tiquete', () => {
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

  it('solo permite cancelar al solicitante mientras el tiquete sigue activo', () => {
    expect(canCancelTicket('open', 'user-1', 'user-1')).toBe(true)
    expect(canCancelTicket('paused', 'user-1', 'user-1')).toBe(true)
    expect(canCancelTicket('open', 'user-1', 'user-2')).toBe(false)
    expect(canCancelTicket('resolved', 'user-1', 'user-1')).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'

import {
  canCancelTicket,
  canManageTicket,
  canResolveWithoutChange,
  commentAuthorLabel,
  targetKindForType,
  ticketOutcomeLabel,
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
    expect(targetKindForType('assignment')).toBe('person')
  })

  it('etiqueta resultados estructurados', () => {
    expect(ticketOutcomeLabel('created')).toBe('Persona creada')
    expect(ticketOutcomeLabel('no_change')).toBe('Sin cambio')
    expect(ticketOutcomeLabel('replaced')).toBe('Medio repuesto')
    expect(ticketOutcomeLabel('assigned')).toBe('Medio asignado')
    expect(ticketOutcomeLabel(null)).toBe('')
  })

  it('solo permite cancelar al solicitante mientras el tiquet sigue activo', () => {
    expect(canCancelTicket('open', 'user-1', 'user-1')).toBe(true)
    expect(canCancelTicket('paused', 'user-1', 'user-1')).toBe(true)
    expect(canCancelTicket('open', 'user-1', 'user-2')).toBe(false)
    expect(canCancelTicket('resolved', 'user-1', 'user-1')).toBe(false)
  })

  it('resuelve el nombre visible de quien comenta', () => {
    const ticket = {
      requesterId: 'requester-1',
      requesterName: 'Sofía Ramírez',
      attendingById: 'attendant-1',
      attendingByName: 'Luis Torres',
    }
    expect(commentAuthorLabel(ticket, 'requester-1')).toBe('Sofía Ramírez')
    expect(commentAuthorLabel(ticket, 'attendant-1')).toBe('Luis Torres')
    expect(commentAuthorLabel(ticket, 'other-account')).toBe('other-account')
    expect(
      commentAuthorLabel({ ...ticket, attendingByName: null }, 'attendant-1'),
    ).toBe('attendant-1')
  })
})

it('permite resolver sin cambio solo con avisos y fuera de fallas', () => {
  expect(
    canResolveWithoutChange({
      type: 'block',
      warnings: ['La persona no está activa.'],
    }),
  ).toBe(true)
  expect(
    canResolveWithoutChange({
      type: 'failure_report',
      warnings: ['El medio ya está dado de baja.'],
    }),
  ).toBe(false)
  expect(canResolveWithoutChange({ type: 'block', warnings: [] })).toBe(false)
})

it('asigna la capacidad de módulo según el tipo de tiquet', () => {
  expect(ticketRequiredCapability('creation')).toBe('personnel.manage')
  expect(ticketRequiredCapability('modification')).toBe('personnel.manage')
  expect(ticketRequiredCapability('termination')).toBe('personnel.manage')
  expect(ticketRequiredCapability('block')).toBe('personnel.manage')
  expect(ticketRequiredCapability('failure_report')).toBe('media.manage')
  expect(ticketRequiredCapability('replacement')).toBe('media.manage')
  expect(ticketRequiredCapability('assignment')).toBe('media.manage')
})

it('decide quién puede gestionar un tiquet en atención', () => {
  const base = {
    status: 'in_progress',
    attendingById: 'attendant-1',
    attendingOwnerEligible: true,
    canAttend: true,
    userId: 'attendant-2',
  }
  expect(canManageTicket({ ...base, status: 'open' })).toBe(true)
  expect(canManageTicket({ ...base, userId: 'attendant-1' })).toBe(true)
  expect(canManageTicket(base)).toBe(false)
  expect(canManageTicket({ ...base, attendingOwnerEligible: false })).toBe(true)
  expect(canManageTicket({ ...base, canAttend: false })).toBe(false)
  expect(
    canManageTicket({ ...base, status: 'paused', userId: 'attendant-1' }),
  ).toBe(true)
  expect(
    canManageTicket({ ...base, status: 'resolved', userId: 'attendant-1' }),
  ).toBe(false)
  expect(
    canManageTicket({
      ...base,
      status: 'rejected',
      attendingOwnerEligible: false,
    }),
  ).toBe(false)
  expect(
    canManageTicket({ ...base, status: 'cancelled', userId: 'attendant-1' }),
  ).toBe(false)
})

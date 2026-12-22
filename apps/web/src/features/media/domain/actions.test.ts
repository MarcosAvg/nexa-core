import { expect, it } from 'vitest'

import { primaryMediaAction, secondaryMediaActions } from './actions'

it('prioriza asignar o registrar responsiva antes de editar', () => {
  expect(
    primaryMediaAction({
      status: 'available',
      hasActiveAssignment: false,
      isDelivered: false,
      canManage: true,
    }),
  ).toBe('assign')
  expect(
    primaryMediaAction({
      status: 'assigned',
      hasActiveAssignment: true,
      isDelivered: false,
      canManage: true,
    }),
  ).toBe('responsiva')
})

it('oculta acciones de administración sin capacidad', () => {
  const state = {
    status: 'available',
    hasActiveAssignment: false,
    isDelivered: false,
    canManage: false,
  }
  expect(primaryMediaAction(state)).toBeNull()
  expect(secondaryMediaActions(state, null)).toEqual([])
})

it('no ofrece permisos ni baja sobre un medio retirado', () => {
  const state = {
    status: 'retired',
    hasActiveAssignment: false,
    isDelivered: false,
    canManage: true,
  }
  expect(secondaryMediaActions(state, 'edit')).toEqual([])
})

it('ofrece devolución y baja cuando hay una asignación activa', () => {
  const state = {
    status: 'delivered',
    hasActiveAssignment: true,
    isDelivered: true,
    canManage: true,
  }
  expect(secondaryMediaActions(state, 'edit')).toEqual([
    'permissions',
    'return',
    'retire',
  ])
})

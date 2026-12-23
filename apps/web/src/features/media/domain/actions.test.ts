import { expect, it } from 'vitest'

import { primaryMediaAction, secondaryMediaActions } from './actions'

const base = {
  status: 'assigned',
  hasActiveAssignment: true,
  isDelivered: false,
  isProgrammed: false,
  requiresProgramming: false,
  requiresResponsiva: true,
  canManage: true,
}

it('prioriza programar, entregar o responsiva antes de editar', () => {
  expect(
    primaryMediaAction({
      ...base,
      status: 'available',
      hasActiveAssignment: false,
    }),
  ).toBe('assign')
  expect(primaryMediaAction({ ...base, requiresProgramming: true })).toBe(
    'program',
  )
  expect(primaryMediaAction({ ...base, requiresResponsiva: false })).toBe(
    'deliver',
  )
  expect(primaryMediaAction(base)).toBe('responsiva')
  expect(
    primaryMediaAction({
      ...base,
      isProgrammed: true,
      requiresProgramming: true,
    }),
  ).toBe('responsiva')
})

it('oculta acciones de administración sin capacidad', () => {
  const state = { ...base, canManage: false }
  expect(primaryMediaAction(state)).toBeNull()
  expect(secondaryMediaActions(state, null)).toEqual([])
})

it('no ofrece desvinculación ni reposición sobre un medio retirado', () => {
  expect(
    secondaryMediaActions(
      { ...base, status: 'retired', hasActiveAssignment: false },
      'edit',
    ),
  ).toEqual([])
})

it('ofrece desvinculación y reposición cuando hay una asignación activa', () => {
  expect(
    secondaryMediaActions(
      { ...base, status: 'delivered', isDelivered: true },
      'edit',
    ),
  ).toEqual(['return', 'replace'])
})

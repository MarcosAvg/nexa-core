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
  canReplace: true,
  canReport: false,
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
  const state = {
    ...base,
    canManage: false,
    canReplace: false,
    canReport: false,
  }
  expect(primaryMediaAction(state)).toBeNull()
  expect(secondaryMediaActions(state, null)).toEqual([])
})

it('ofrece reponer solo con asignación activa y permiso', () => {
  expect(
    secondaryMediaActions({ ...base, hasActiveAssignment: false }, null),
  ).not.toContain('replace')
  expect(
    secondaryMediaActions(
      { ...base, status: 'available', hasActiveAssignment: false },
      'assign',
    ),
  ).not.toContain('replace')
  expect(
    secondaryMediaActions(
      { ...base, canManage: false, canReplace: true },
      null,
    ),
  ).toEqual(['replace'])
})

it('no ofrece desvinculación sobre un medio retirado', () => {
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
  ).toEqual(['return', 'retire', 'replace'])
})

it('ofrece dar de baja medios no retirados con permiso de gestión', () => {
  expect(
    secondaryMediaActions(
      { ...base, status: 'available', hasActiveAssignment: false },
      'assign',
    ),
  ).toContain('retire')
  expect(
    secondaryMediaActions(
      { ...base, status: 'delivered', isDelivered: true },
      'edit',
    ),
  ).toContain('retire')
  expect(
    secondaryMediaActions(
      {
        ...base,
        status: 'available',
        hasActiveAssignment: false,
        canManage: false,
      },
      null,
    ),
  ).not.toContain('retire')
})

it('ofrece reactivar un medio dado de baja como acción principal', () => {
  expect(
    primaryMediaAction({
      ...base,
      status: 'retired',
      hasActiveAssignment: false,
    }),
  ).toBe('reactivate')
  expect(
    primaryMediaAction({
      ...base,
      status: 'retired',
      hasActiveAssignment: false,
      canManage: false,
    }),
  ).toBeNull()
})

it('ofrece reportar falla con permiso de solicitud', () => {
  const state = {
    ...base,
    canManage: false,
    canReplace: false,
    canReport: true,
  }
  expect(secondaryMediaActions(state, null)).toEqual(['report'])
  expect(secondaryMediaActions({ ...state, status: 'retired' }, null)).toEqual(
    [],
  )
})

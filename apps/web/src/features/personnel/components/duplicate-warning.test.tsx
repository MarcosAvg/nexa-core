import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import type { DuplicateCandidate } from '../schemas'
import { DuplicateWarning } from './duplicate-warning'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) =>
    createElement('a', null, children),
}))

const candidate: DuplicateCandidate = {
  id: 'person-1',
  firstName: 'Ana',
  lastName: 'Pérez',
  employeeNumber: 'E-100',
  organizationalUnitId: 'unit-1',
  buildingId: 'building-1',
  inScope: true,
  mediaTypeNames: ['Tarjeta RFID'],
}

it('muestra candidatos fuera de alcance sin enlace al detalle', () => {
  const markup = renderToStaticMarkup(
    <DuplicateWarning
      duplicates={[{ ...candidate, inScope: false, mediaTypeNames: [] }]}
      units={[]}
      nodes={[]}
    />,
  )
  expect(markup).toContain('Fuera de tu alcance')
  expect(markup).not.toContain('<a')
})

it('enlaza candidatos dentro del alcance', () => {
  const markup = renderToStaticMarkup(
    <DuplicateWarning duplicates={[candidate]} units={[]} nodes={[]} />,
  )
  expect(markup).toContain('<a')
  expect(markup).not.toContain('Fuera de tu alcance')
})

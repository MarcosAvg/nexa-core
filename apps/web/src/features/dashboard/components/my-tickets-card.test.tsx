import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import { MyTicketsCardView } from './my-tickets-card'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) =>
    createElement('a', null, children),
}))

it('muestra seguimiento de mis tiquets', () => {
  const markup = renderToStaticMarkup(
    <MyTicketsCardView
      data={{
        total: 3,
        active: 1,
        byStatus: { open: 1, resolved: 1, rejected: 1 },
        byType: { block: 2, creation: 1 },
        byOutcome: { blocked: 1 },
        avgResolutionSeconds: 3600,
        recent: [
          {
            id: 'ticket-1',
            type: 'block',
            status: 'open',
            createdAt: '2027-01-01T10:00:00.000Z',
            updatedAt: '2027-01-01T10:00:00.000Z',
          },
        ],
      }}
      loading={false}
      error={false}
      attending={2}
    />,
  )
  expect(markup).toContain('Mis tiquets')
  expect(markup).toContain('Activos')
  expect(markup).toContain('Resueltos')
  expect(markup).toContain('Atendiendo')
  expect(markup).toContain('Ver todos mis tiquets')
})

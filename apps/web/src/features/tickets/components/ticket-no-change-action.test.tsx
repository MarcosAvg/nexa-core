import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { TicketDetail } from '../schemas'
import { TicketNoChangeAction } from './ticket-no-change-action'

const api = vi.hoisted(() => ({ resolveTicket: vi.fn() }))

vi.mock('../api/tickets-api', () => ({ resolveTicket: api.resolveTicket }))
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }))

const ticket = {
  id: 'ticket-1',
  type: 'block',
  status: 'in_progress',
  requesterId: 'user-1',
  requesterName: 'Sofía Ramírez',
  targetName: 'Ana Pérez',
  targetPersonId: 'person-1',
  targetMediaId: null,
  description: null,
  requestData: {},
  resolutionData: {},
  attendingById: 'user-2',
  attendingByName: 'Luis Torres',
  resolutionOutcome: null,
  pauseReason: null,
  rejectionReason: null,
  createdAt: '2026-12-30T10:00:00.000Z',
  updatedAt: '2026-12-30T10:00:00.000Z',
  comments: [],
  timeline: [],
  warnings: ['La persona no está activa.'],
  attendingOwnerEligible: true,
} satisfies TicketDetail

function renderStatic(item: TicketDetail): string {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <TicketNoChangeAction ticket={item} onClose={() => {}} />
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
})

describe('TicketNoChangeAction', () => {
  it('se oculta en reportes de falla o sin avisos', () => {
    expect(
      renderStatic({ ...ticket, type: 'failure_report', warnings: [] }),
    ).toBe('')
    expect(renderStatic({ ...ticket, warnings: [] })).toBe('')
  })

  it('resuelve sin cambio después de confirmar', async () => {
    api.resolveTicket.mockResolvedValue(ticket)
    const onClose = vi.fn()
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    })
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <TicketNoChangeAction ticket={ticket} onClose={onClose} />
        </QueryClientProvider>,
      )
    })
    const trigger = Array.from(container.querySelectorAll('button')).find(
      (item) => item.textContent === 'Resolver sin cambio',
    )
    expect(trigger).not.toBeUndefined()
    await act(async () => {
      trigger?.click()
    })
    const confirm = Array.from(
      document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    ).find((item) => item.textContent === 'Resolver sin cambio')
    expect(confirm).not.toBeUndefined()
    await act(async () => {
      confirm?.click()
    })
    await vi.waitFor(() =>
      expect(api.resolveTicket).toHaveBeenCalledWith('ticket-1', {
        outcome: 'no_change',
      }),
    )
    expect(onClose).toHaveBeenCalled()
    act(() => root.unmount())
    container.remove()
  })
})

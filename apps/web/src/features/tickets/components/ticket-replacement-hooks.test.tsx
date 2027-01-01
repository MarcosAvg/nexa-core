import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ticketsKeys } from '@/lib/query-keys'
import type { TicketDetail } from '../schemas'
import { useReplacementOldMedia } from './ticket-replacement-hooks'

const api = vi.hoisted(() => ({
  fetchTicketResolveMediaContext: vi.fn(),
}))

vi.mock('../api/tickets-api', () => ({
  fetchTicketResolveMediaContext: api.fetchTicketResolveMediaContext,
  fetchTicketMediaOptions: vi.fn(),
  resolveTicket: vi.fn(),
}))

const ticket = {
  id: 'ticket-1',
  type: 'replacement',
} as TicketDetail

function Probe() {
  const { options } = useReplacementOldMedia(ticket)
  return <p>{options.map((item) => item.id).join(',')}</p>
}

afterEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
})

describe('useReplacementOldMedia', () => {
  it('no reutiliza el contexto de persona de la ficha', async () => {
    api.fetchTicketResolveMediaContext.mockResolvedValue({
      person: null,
      media: [
        {
          id: 'media-1',
          assignmentId: 'assignment-1',
          mediaTypeId: 'type-1',
          mediaTypeName: 'Tarjeta RFID',
          mediaTypeColor: 'blue',
          identifier: 'MED-018',
          status: 'delivered',
          assignedAt: '2026-12-31T19:05:09.047Z',
          programmedAt: null,
          deliveredAt: null,
          requiresProgramming: false,
          requiresResponsiva: false,
          accessNodeIds: [],
        },
      ],
      targetMedia: null,
    })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
    })
    client.setQueryData(ticketsKeys.resolveContext('ticket-1'), null)
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <Probe />
        </QueryClientProvider>,
      )
    })
    await vi.waitFor(() => expect(container.textContent).toBe('media-1'))
    expect(api.fetchTicketResolveMediaContext).toHaveBeenCalledWith('ticket-1')
    act(() => root.unmount())
    container.remove()
  })
})

import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  createTicketFromAction,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'

let fixture: ActionTicketsFixture

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

it('solo la cuenta que toma el tiquet puede pausarlo o resolverlo', async () => {
  const { ctx, adminCookie, personId, requester, personnelManager } = fixture
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'block',
    { personId },
  )
  const started = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/start`,
    headers: cookieHeaders(personnelManager.cookie),
  })
  assertStatus(started, 200, 'start by owner')
  expect(started.json<{ attendingById: string | null }>().attendingById).toBe(
    personnelManager.id,
  )
  const otherPause = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/pause`,
    headers: cookieHeaders(adminCookie),
    payload: { reason: 'Intento ajeno' },
  })
  expect(otherPause.statusCode).toBe(403)
  const ownedPause = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/pause`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: { reason: 'Esperando respuesta' },
  })
  assertStatus(ownedPause, 200, 'pause by owner')
  const otherResolve = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: { outcome: 'blocked' },
  })
  expect(otherResolve.statusCode).toBe(403)
})

it('devuelve línea de tiempo y el filtro de mis tiquets', async () => {
  const { ctx, personId, requester, personnelManager } = fixture
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'block',
    { personId },
  )
  await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/start`,
    headers: cookieHeaders(personnelManager.cookie),
  })
  const mine = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets?attending=me',
    headers: cookieHeaders(personnelManager.cookie),
  })
  expect(
    mine.json<{ items: Array<{ id: string }> }>().items.map((item) => item.id),
  ).toContain(ticket.id)
  const resumed = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: { outcome: 'blocked', note: 'Bloqueo validado' },
  })
  assertStatus(resumed, 200, 'resolve by owner')
  const timeline = resumed.json<{
    timeline: Array<{ action: string; actorId: string }>
  }>().timeline
  expect(timeline.map((event) => event.action)).toEqual(
    expect.arrayContaining(['created', 'start', 'resolved']),
  )
  expect(timeline.some((event) => event.actorId === personnelManager.id)).toBe(
    true,
  )
})

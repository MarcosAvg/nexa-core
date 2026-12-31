import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  createTicketFromAction,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import { assignMedia, createMedia } from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

async function mediaStatus(mediaId: string): Promise<string> {
  const response = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(response, 200, 'media status')
  return response.json<{ status: string }>().status
}

async function startTicket(ticketId: string): Promise<void> {
  const response = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(response, 200, 'start ticket')
}

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

it('resuelve con medio de reemplazo y destino distintos de los solicitados', async () => {
  const { ctx, adminCookie, base, personId, requester } = fixture
  const oldX = await createMedia(ctx, adminCookie, base, {
    identifier: 'X-OLD',
  })
  const newY = await createMedia(ctx, adminCookie, base, {
    identifier: 'Y-REQ',
  })
  const newZ = await createMedia(ctx, adminCookie, base, {
    identifier: 'Z-ALT',
  })
  await assignMedia(ctx, adminCookie, oldX, personId)
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'replacement',
    {
      personId,
      data: {
        oldMediaId: oldX,
        replacementMediaId: newY,
        oldMediaAction: 'retire',
      },
    },
  )
  const retired = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${newY}/retire`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(retired, 200, 'retire requested replacement')
  await startTicket(ticket.id)
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: {
      outcome: 'replaced',
      oldMediaId: oldX,
      oldMediaAction: 'return',
      replacementMediaId: newZ,
    },
  })
  assertStatus(resolved, 200, 'resolve replacement ticket')
  const body = resolved.json<{
    status: string
    resolutionData: {
      oldMediaAction?: string
      replacementMediaId?: string
    }
  }>()
  expect(body.status).toBe('resolved')
  expect(body.resolutionData.oldMediaAction).toBe('return')
  expect(body.resolutionData.replacementMediaId).toBe(newZ)
  expect(await mediaStatus(oldX)).toBe('available')
  expect(await mediaStatus(newZ)).toBe('assigned')
})

it('rechaza cambiar el medio anterior solicitado', async () => {
  const { ctx, adminCookie, base, personId, requester } = fixture
  const oldX = await createMedia(ctx, adminCookie, base, {
    identifier: 'X2-OLD',
  })
  const newY = await createMedia(ctx, adminCookie, base, {
    identifier: 'Y2-REQ',
  })
  await assignMedia(ctx, adminCookie, oldX, personId)
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'replacement',
    {
      personId,
      data: {
        oldMediaId: oldX,
        replacementMediaId: newY,
        oldMediaAction: 'retire',
      },
    },
  )
  await startTicket(ticket.id)
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: {
      outcome: 'replaced',
      oldMediaId: '00000000-0000-4000-8000-000000000001',
      oldMediaAction: 'retire',
      replacementMediaId: newY,
    },
  })
  expect(resolved.statusCode).toBe(422)
  expect(resolved.json()).toMatchObject({
    error: { code: 'invalid_replacement' },
  })
})

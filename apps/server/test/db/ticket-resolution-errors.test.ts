import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  actionRequest,
  closeActionTickets,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import {
  createMedia,
  createPerson,
  personPayload,
} from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

async function startAndResolve(
  ticketId: string,
  payload: Record<string, unknown>,
) {
  const started = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(started, 200, 'start ticket')
  return fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(fixture.adminCookie),
    payload,
  })
}

async function ticketStatus(ticketId: string): Promise<string> {
  const response = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticketId}`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(response, 200, 'get ticket')
  return response.json<{ status: string }>().status
}

it('reporta cuenta ya vinculada al resolver una modificación', async () => {
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    email: 'cuenta.vinculada@example.com',
    userId: fixture.requester.id,
  })
  const creation = await actionRequest(
    fixture,
    fixture.requester.cookie,
    'modification',
    {
      personId: fixture.personId,
      data: { userId: fixture.requester.id },
    },
  )
  assertStatus(creation, 202, 'create modification ticket')
  const ticketId = creation.json<{ ticket: { id: string } }>().ticket.id

  const resolved = await startAndResolve(ticketId, {})
  expect(resolved.statusCode).toBe(409)
  expect(resolved.json()).toMatchObject({
    error: {
      code: 'account_already_linked',
      message: 'La cuenta ya está vinculada a otra persona',
    },
  })
  expect(await ticketStatus(ticketId)).toBe('in_progress')
})

it('reporta folio duplicado al crear y asignar un medio', async () => {
  await createMedia(fixture.ctx, fixture.adminCookie, fixture.base, {
    identifier: 'DUP-FOLIO',
  })
  const access = {
    floorAccess: [
      {
        mediaTypeId: fixture.base.mediaTypeId,
        floorIds: [fixture.base.floorId],
      },
    ],
    specialAccessIds: [],
  }
  const payload = {
    ...personPayload(fixture.base, { email: 'folio.duplicado@example.com' }),
    access,
  }
  const creation = await actionRequest(
    fixture,
    fixture.requester.cookie,
    'creation',
    { data: payload },
  )
  assertStatus(creation, 202, 'create creation ticket')
  const ticketId = creation.json<{ ticket: { id: string } }>().ticket.id

  const resolved = await startAndResolve(ticketId, {
    changes: { ...payload, email: 'folio.duplicado.corregido@example.com' },
    mediaAssignments: [
      {
        mediaTypeId: fixture.base.mediaTypeId,
        newMediaIdentifier: 'DUP-FOLIO',
      },
    ],
  })
  expect(resolved.statusCode).toBe(409)
  expect(resolved.json()).toMatchObject({
    error: {
      code: 'identifier_taken',
      message: 'Ya existe un medio con ese folio en este tipo',
    },
  })
  expect(await ticketStatus(ticketId)).toBe('in_progress')
})

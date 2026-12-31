import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import { createMedia, createPerson } from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

async function requestAssignment(cookie: string) {
  return fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${fixture.personId}/assignment-request`,
    headers: cookieHeaders(cookie),
    payload: { mediaTypeId: fixture.base.mediaTypeId },
  })
}

async function startTicket(ticketId: string) {
  const started = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(fixture.mediaManager.cookie),
  })
  assertStatus(started, 200, 'start assignment ticket')
}

it('impide solicitar asignación sin accesos del tipo de medio', async () => {
  const personId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { email: 'sin.accesos@example.com' },
  )
  const response = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/assignment-request`,
    headers: cookieHeaders(fixture.requester.cookie),
    payload: { mediaTypeId: fixture.base.mediaTypeId },
  })
  expect(response.statusCode).toBe(422)
  expect(response.json()).toMatchObject({
    error: { code: 'access_required' },
  })

  const otherType = await fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(fixture.adminCookie),
    payload: {
      name: 'Tipo sin acceso',
      buildingIds: [fixture.base.buildingId],
    },
  })
  assertStatus(otherType, 201, 'create other media type')
  const otherId = otherType.json<{ id: string }>().id
  const other = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${fixture.personId}/assignment-request`,
    headers: cookieHeaders(fixture.requester.cookie),
    payload: { mediaTypeId: otherId },
  })
  expect(other.statusCode).toBe(422)
  expect(other.json()).toMatchObject({
    error: { code: 'access_required' },
  })
})

it('bloquea la asignación si los accesos desaparecen antes de resolver', async () => {
  const mediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'ASSIGN-NO-ACCESS' },
  )
  const created = await requestAssignment(fixture.requester.cookie)
  assertStatus(created, 202, 'create assignment ticket')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id
  await startTicket(ticketId)
  const updated = await fixture.ctx.app.inject({
    method: 'PUT',
    url: `/api/personnel/${fixture.personId}/access`,
    headers: cookieHeaders(fixture.adminCookie),
    payload: { floorAccess: [], specialAccessIds: [] },
  })
  assertStatus(updated, 200, 'remove person access')
  try {
    const resolved = await fixture.ctx.app.inject({
      method: 'POST',
      url: `/api/tickets/${ticketId}/resolve`,
      headers: cookieHeaders(fixture.mediaManager.cookie),
      payload: { mediaId },
    })
    expect(resolved.statusCode).toBe(422)
    expect(resolved.json()).toMatchObject({
      error: { code: 'access_required' },
    })
  } finally {
    await fixture.ctx.app.inject({
      method: 'PUT',
      url: `/api/personnel/${fixture.personId}/access`,
      headers: cookieHeaders(fixture.adminCookie),
      payload: {
        floorAccess: [
          {
            mediaTypeId: fixture.base.mediaTypeId,
            floorIds: [fixture.base.floorId],
          },
        ],
        specialAccessIds: [],
      },
    })
  }
})

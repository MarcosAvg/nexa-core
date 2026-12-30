import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  actionRequest,
  closeActionTickets,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import { personPayload } from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

const accessFor = (mediaTypeIds: string[]) => ({
  floorAccess: mediaTypeIds.map((mediaTypeId) => ({
    mediaTypeId,
    floorIds: [fixture.base.floorId],
  })),
  specialAccessIds: [],
})

async function createTicket(
  email: string,
  access = accessFor([fixture.base.mediaTypeId]),
) {
  const response = await actionRequest(
    fixture,
    fixture.requester.cookie,
    'creation',
    { data: { ...personPayload(fixture.base, { email }), access } },
  )
  assertStatus(response, 202, 'create creation ticket')
  return response.json<{ ticket: { id: string } }>().ticket
}

async function resolveTicket(
  ticketId: string,
  payload: Record<string, unknown>,
) {
  const started = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(started, 200, 'start creation ticket')
  const resolved = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(fixture.adminCookie),
    payload,
  })
  assertStatus(resolved, 200, 'resolve creation ticket')
  return resolved.json<{
    resolutionData: { unassignedMediaTypes?: string[] }
  }>().resolutionData
}

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

it('marca los tipos de medio sin asignar al resolver un alta', async () => {
  const ticket = await createTicket('alta.faltante@example.com')
  const resolutionData = await resolveTicket(ticket.id, {
    outcome: 'created',
  })
  expect(resolutionData.unassignedMediaTypes).toEqual([
    fixture.base.mediaTypeId,
  ])
})

it('solo marca los tipos faltantes cuando se asigna parte del alta', async () => {
  const otherType = await fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(fixture.adminCookie),
    payload: {
      name: 'Tipo faltante parcial',
      buildingIds: [fixture.base.buildingId],
    },
  })
  assertStatus(otherType, 201, 'create second media type')
  const otherTypeId = otherType.json<{ id: string }>().id
  const media = await fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/access-media',
    headers: cookieHeaders(fixture.adminCookie),
    payload: {
      mediaTypeId: fixture.base.mediaTypeId,
      identifier: 'ALTA-PARCIAL-1',
    },
  })
  assertStatus(media, 201, 'create available media')
  const ticket = await createTicket(
    'alta.parcial@example.com',
    accessFor([fixture.base.mediaTypeId, otherTypeId]),
  )
  const resolutionData = await resolveTicket(ticket.id, {
    outcome: 'created',
    mediaAssignments: [
      {
        mediaTypeId: fixture.base.mediaTypeId,
        mediaId: media.json<{ id: string }>().id,
      },
    ],
  })
  expect(resolutionData.unassignedMediaTypes).toEqual([otherTypeId])
})

it('no marca faltantes cuando se quitan los pisos del tipo', async () => {
  const ticket = await createTicket('alta.quitados@example.com')
  const resolutionData = await resolveTicket(ticket.id, {
    outcome: 'created',
    changes: {
      ...personPayload(fixture.base, {
        email: 'alta.quitados@example.com',
      }),
      access: { floorAccess: [], specialAccessIds: [] },
    },
  })
  expect(resolutionData.unassignedMediaTypes).toBeUndefined()
})

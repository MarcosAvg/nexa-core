import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import { assignMedia, createMedia, createPerson } from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

async function createMediaType(name: string): Promise<string> {
  const response = await fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(fixture.adminCookie),
    payload: { name, buildingIds: [fixture.base.buildingId] },
  })
  assertStatus(response, 201, 'create media type')
  return response.json<{ id: string }>().id
}

function accessFor(mediaTypeIds: string[]) {
  return {
    floorAccess: mediaTypeIds.map((mediaTypeId) => ({
      mediaTypeId,
      floorIds: [fixture.base.floorId],
    })),
    specialAccessIds: [],
  }
}

async function startAndResolve(
  ticketId: string,
  payload: Record<string, unknown>,
) {
  const started = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(started, 200, 'start modification')
  return fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(fixture.adminCookie),
    payload,
  })
}

it('asigna medios requeridos al resolver una modificación de accesos', async () => {
  const secondTypeId = await createMediaType('Kone modificación')
  const baseMediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'MOD-BASE' },
  )
  await assignMedia(
    fixture.ctx,
    fixture.adminCookie,
    baseMediaId,
    fixture.personId,
  )
  const secondMediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { mediaTypeId: secondTypeId, identifier: 'MOD-KONE' },
  )
  const request = await fixture.ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${fixture.personId}`,
    headers: cookieHeaders(fixture.requester.cookie),
    payload: {
      access: accessFor([fixture.base.mediaTypeId, secondTypeId]),
    },
  })
  assertStatus(request, 202, 'request modification with access')
  const ticketId = request.json<{ ticket: { id: string } }>().ticket.id
  const resolved = await startAndResolve(ticketId, {
    mediaAssignments: [{ mediaTypeId: secondTypeId, mediaId: secondMediaId }],
  })
  assertStatus(resolved, 200, 'resolve modification with media')
  const body = resolved.json<{
    resolutionData: {
      mediaAssignments?: Array<{ mediaId: string }>
      unassignedMediaTypes?: string[]
    }
  }>()
  expect(body.resolutionData.mediaAssignments?.[0]?.mediaId).toBe(secondMediaId)
  expect(body.resolutionData.unassignedMediaTypes).toBeUndefined()
  const media = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${fixture.personId}/media`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  expect(
    media
      .json<{ items: Array<{ id: string }> }>()
      .items.some((item) => item.id === secondMediaId),
  ).toBe(true)
})

it('registra tipos sin medio al resolver una modificación sin asignaciones', async () => {
  const personId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { email: 'mod.sin.media@example.com' },
  )
  const request = await fixture.ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(fixture.requester.cookie),
    payload: { access: accessFor([fixture.base.mediaTypeId]) },
  })
  assertStatus(request, 202, 'request access modification')
  const ticketId = request.json<{ ticket: { id: string } }>().ticket.id
  const resolved = await startAndResolve(ticketId, {})
  assertStatus(resolved, 200, 'resolve modification without media')
  const resolutionData = resolved.json<{
    resolutionData: { unassignedMediaTypes?: string[] }
  }>().resolutionData
  expect(resolutionData.unassignedMediaTypes).toEqual([
    fixture.base.mediaTypeId,
  ])
})

it('rechaza asignar un tipo que no corresponde a los accesos de la modificación', async () => {
  const secondTypeId = await createMediaType('Kone no solicitada')
  const mediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { mediaTypeId: secondTypeId, identifier: 'MOD-WRONG' },
  )
  const request = await fixture.ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${fixture.personId}`,
    headers: cookieHeaders(fixture.requester.cookie),
    payload: { access: accessFor([fixture.base.mediaTypeId]) },
  })
  assertStatus(request, 202, 'request base access modification')
  const ticketId = request.json<{ ticket: { id: string } }>().ticket.id
  const resolved = await startAndResolve(ticketId, {
    mediaAssignments: [{ mediaTypeId: secondTypeId, mediaId }],
  })
  expect(resolved.statusCode).toBe(422)
  expect(resolved.json()).toMatchObject({
    error: { code: 'invalid_assignment' },
  })
})

it('permite asignar un medio faltante en una modificación sin cambio de accesos', async () => {
  const personId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      email: 'mod.datos.media@example.com',
      access: accessFor([fixture.base.mediaTypeId]),
    },
  )
  const mediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'MOD-DATA-BASE' },
  )
  const request = await fixture.ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(fixture.requester.cookie),
    payload: { position: 'Supervisora' },
  })
  assertStatus(request, 202, 'request data modification')
  const ticketId = request.json<{ ticket: { id: string } }>().ticket.id
  const resolved = await startAndResolve(ticketId, {
    mediaAssignments: [{ mediaTypeId: fixture.base.mediaTypeId, mediaId }],
  })
  assertStatus(resolved, 200, 'resolve data modification with media')
  const person = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  expect(
    person
      .json<{ media: Array<{ mediaTypeId: string }> }>()
      .media.some((item) => item.mediaTypeId === fixture.base.mediaTypeId),
  ).toBe(true)
})

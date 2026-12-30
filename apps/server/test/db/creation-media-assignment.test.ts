import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  actionRequest,
  closeActionTickets,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import {
  assignMedia,
  createMedia,
  personPayload,
} from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

const accessPayload = (mediaTypeId = fixture.base.mediaTypeId) => ({
  floorAccess: [{ mediaTypeId, floorIds: [fixture.base.floorId] }],
  specialAccessIds: [],
})

async function createCreationTicket(
  email: string,
  access = accessPayload(),
): Promise<{ id: string }> {
  const response = await actionRequest(
    fixture,
    fixture.requester.cookie,
    'creation',
    {
      data: {
        ...personPayload(fixture.base, { email }),
        access,
      },
    },
  )
  assertStatus(response, 202, 'create creation ticket')
  return response.json<{ ticket: { id: string } }>().ticket
}

async function startAndResolve(
  ticketId: string,
  cookie: string,
  payload: Record<string, unknown>,
) {
  const started = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(cookie),
  })
  assertStatus(started, 200, 'start creation ticket')
  return fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(cookie),
    payload,
  })
}

async function personExistsByEmail(email: string) {
  const response = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/personnel?search=${encodeURIComponent(email)}&page=1&pageSize=20`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(response, 200, 'list personnel')
  return response
    .json<{ items: Array<{ email: string | null }> }>()
    .items.some((item) => item.email === email)
}

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

it('asigna un medio existente al resolver un alta', async () => {
  const mediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'ALTA-MEDIA-1' },
  )
  const ticket = await createCreationTicket('alta.media@example.com')
  const resolved = await startAndResolve(ticket.id, fixture.adminCookie, {
    outcome: 'created',
    mediaAssignments: [{ mediaTypeId: fixture.base.mediaTypeId, mediaId }],
  })
  assertStatus(resolved, 200, 'resolve creation with media')
  const body = resolved.json<{
    resolutionData: {
      personId: string
      mediaAssignments?: Array<{
        mediaTypeId: string
        mediaId: string
        assignmentId: string
      }>
    }
  }>()
  expect(body.resolutionData.mediaAssignments?.[0]?.mediaId).toBe(mediaId)
  expect(body.resolutionData.mediaAssignments?.[0]?.mediaTypeId).toBe(
    fixture.base.mediaTypeId,
  )
  const person = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${body.resolutionData.personId}/media`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(person, 200, 'person media')
  expect(
    person
      .json<{ items: Array<{ id: string }> }>()
      .items.map((item) => item.id),
  ).toContain(mediaId)
  const media = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  expect(media.json<{ status: string }>().status).toBe('assigned')
})

it('crea y asigna un medio nuevo al resolver un alta con varios tipos', async () => {
  const otherType = await fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(fixture.adminCookie),
    payload: {
      name: 'Tipo alta múltiple',
      buildingIds: [fixture.base.buildingId],
    },
  })
  assertStatus(otherType, 201, 'create second media type')
  const otherTypeId = otherType.json<{ id: string }>().id
  const firstMediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'ALTA-MULTI-1' },
  )
  const ticket = await createCreationTicket('alta.multiple@example.com', {
    floorAccess: [
      {
        mediaTypeId: fixture.base.mediaTypeId,
        floorIds: [fixture.base.floorId],
      },
      { mediaTypeId: otherTypeId, floorIds: [fixture.base.floorId] },
    ],
    specialAccessIds: [],
  })
  const resolved = await startAndResolve(ticket.id, fixture.adminCookie, {
    outcome: 'created',
    mediaAssignments: [
      { mediaTypeId: fixture.base.mediaTypeId, mediaId: firstMediaId },
      { mediaTypeId: otherTypeId, newMediaIdentifier: 'ALTA-MULTI-2' },
    ],
  })
  assertStatus(resolved, 200, 'resolve creation with multiple media')
  const assignments = resolved.json<{
    resolutionData: {
      mediaAssignments?: Array<{ mediaTypeId: string; mediaId: string }>
    }
  }>().resolutionData.mediaAssignments
  expect(assignments).toHaveLength(2)
  expect(assignments?.[1]?.mediaId).toBeTruthy()
})

it('exige media.manage para asignar medios durante la resolución', async () => {
  const mediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'ALTA-FORBIDDEN' },
  )
  const ticket = await createCreationTicket('alta.prohibida@example.com')
  const resolved = await startAndResolve(
    ticket.id,
    fixture.personnelManager.cookie,
    {
      outcome: 'created',
      mediaAssignments: [{ mediaTypeId: fixture.base.mediaTypeId, mediaId }],
    },
  )
  assertStatus(resolved, 403, 'resolve creation media without media.manage')
  expect(await personExistsByEmail('alta.prohibida@example.com')).toBe(false)
})

it('rechaza medios de tipos no solicitados y revierte el alta', async () => {
  const otherType = await fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(fixture.adminCookie),
    payload: {
      name: 'Tipo no solicitado',
      buildingIds: [fixture.base.buildingId],
    },
  })
  assertStatus(otherType, 201, 'create unrelated media type')
  const otherTypeId = otherType.json<{ id: string }>().id
  const mediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { mediaTypeId: otherTypeId, identifier: 'ALTA-MISMATCH' },
  )
  const ticket = await createCreationTicket('alta.mismatch@example.com')
  const resolved = await startAndResolve(ticket.id, fixture.adminCookie, {
    outcome: 'created',
    mediaAssignments: [{ mediaTypeId: otherTypeId, mediaId }],
  })
  assertStatus(resolved, 422, 'resolve mismatch media type')
  expect(await personExistsByEmail('alta.mismatch@example.com')).toBe(false)
})

it('revierte toda el alta si el medio elegido deja de estar disponible', async () => {
  const mediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'ALTA-UNAVAILABLE' },
  )
  await assignMedia(fixture.ctx, fixture.adminCookie, mediaId, fixture.personId)
  const ticket = await createCreationTicket('alta.revertida@example.com')
  const resolved = await startAndResolve(ticket.id, fixture.adminCookie, {
    outcome: 'created',
    mediaAssignments: [{ mediaTypeId: fixture.base.mediaTypeId, mediaId }],
  })
  expect(resolved.statusCode).toBe(409)
  expect(await personExistsByEmail('alta.revertida@example.com')).toBe(false)
})

it('reserva las opciones de medios de un alta para media.manage', async () => {
  const ticket = await createCreationTicket('alta.opciones@example.com')
  const url = `/api/tickets/${ticket.id}/media-options?mediaTypeId=${fixture.base.mediaTypeId}`
  const forbidden = await fixture.ctx.app.inject({
    method: 'GET',
    url,
    headers: cookieHeaders(fixture.personnelManager.cookie),
  })
  expect(forbidden.statusCode).toBe(403)
  const allowed = await fixture.ctx.app.inject({
    method: 'GET',
    url,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(allowed, 200, 'creation media options for media manager')
})

it('permite quitar pisos y anotar cuando no se asignan medios', async () => {
  const ticket = await createCreationTicket('alta.sinmedios@example.com')
  const resolved = await startAndResolve(ticket.id, fixture.adminCookie, {
    outcome: 'created',
    changes: {
      ...personPayload(fixture.base, {
        email: 'alta.sinmedios@example.com',
      }),
      access: { floorAccess: [], specialAccessIds: [] },
    },
    note: 'No se asignaron medios de acceso',
  })
  assertStatus(resolved, 200, 'resolve creation without media')
  const body = resolved.json<{
    resolutionData: {
      personId: string
      note?: string
      access?: { floorAccess: unknown[] }
    }
  }>()
  expect(body.resolutionData.access?.floorAccess).toEqual([])
  expect(body.resolutionData.note).toBe('No se asignaron medios de acceso')
  const person = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${body.resolutionData.personId}`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  expect(person.json<{ floorAccess: unknown[] }>().floorAccess).toHaveLength(0)
})

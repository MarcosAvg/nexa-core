import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import { createMedia } from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

async function requestAssignment(
  cookie: string,
  payload: Record<string, unknown> = {},
) {
  return fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${fixture.personId}/assignment-request`,
    headers: cookieHeaders(cookie),
    payload: {
      mediaTypeId: fixture.base.mediaTypeId,
      ...payload,
    },
  })
}

async function startTicket(
  ticketId: string,
  cookie = fixture.mediaManager.cookie,
) {
  return fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(cookie),
  })
}

async function holdTicketLock(ticketId: string) {
  let markLocked!: () => void
  let releaseLock!: () => void
  const ready = new Promise<void>((resolve) => {
    markLocked = resolve
  })
  const locked = new Promise<void>((resolve) => {
    releaseLock = resolve
  })
  const transaction = fixture.ctx.db.transaction(async (tx) => {
    await tx.execute(sql`
      select id from public.tickets where id = ${ticketId} for update
    `)
    markLocked()
    await locked
  })
  await ready
  return {
    release: () => releaseLock(),
    transaction,
  }
}

it('crea la solicitud y la resuelve asignando un medio disponible', async () => {
  const mediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      identifier: 'ASSIGN-EXISTING',
    },
  )
  const created = await requestAssignment(fixture.requester.cookie, {
    description: 'Requiere tarjeta de acceso',
  })
  assertStatus(created, 202, 'create assignment ticket')
  const ticket = created.json<{
    ticket: { id: string; type: string; targetPersonId: string }
  }>().ticket
  expect(ticket.type).toBe('assignment')
  expect(ticket.targetPersonId).toBe(fixture.personId)

  const forbidden = await startTicket(
    ticket.id,
    fixture.personnelManager.cookie,
  )
  expect(forbidden.statusCode).toBe(403)

  const started = await startTicket(ticket.id)
  assertStatus(started, 200, 'start assignment ticket')
  const resolved = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(fixture.mediaManager.cookie),
    payload: { mediaId },
  })
  assertStatus(resolved, 200, 'resolve assignment ticket')
  const body = resolved.json<{
    status: string
    resolutionOutcome: string
    resolutionData: { mediaId?: string }
  }>()
  expect(body.status).toBe('resolved')
  expect(body.resolutionOutcome).toBe('assigned')
  expect(body.resolutionData.mediaId).toBe(mediaId)

  const personMedia = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${fixture.personId}/media`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  expect(
    personMedia
      .json<{ items: Array<{ id: string }> }>()
      .items.some((item) => item.id === mediaId),
  ).toBe(true)
})

it('permite crear y asignar un medio nuevo al resolver', async () => {
  const created = await requestAssignment(fixture.requester.cookie)
  assertStatus(created, 202, 'create second assignment ticket')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id
  await startTicket(ticketId)
  const resolved = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(fixture.mediaManager.cookie),
    payload: { newMediaIdentifier: 'ASSIGN-NEW' },
  })
  assertStatus(resolved, 200, 'resolve new media assignment')
  const body = resolved.json<{
    resolutionOutcome: string
    resolutionData: { mediaId?: string }
  }>()
  expect(body.resolutionOutcome).toBe('assigned')
  expect(body.resolutionData.mediaId).toBeTruthy()
  const media = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${body.resolutionData.mediaId}`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  const dto = media.json<{ identifier: string; status: string }>()
  expect(dto.identifier).toBe('ASSIGN-NEW')
  expect(dto.status).toBe('assigned')
})

it('rechaza resolver sin medio o con un medio de otro tipo', async () => {
  const otherType = await fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(fixture.adminCookie),
    payload: {
      name: 'Tipo alterno',
      buildingIds: [fixture.base.buildingId],
    },
  })
  assertStatus(otherType, 201, 'create alternate media type')
  const otherTypeId = otherType.json<{ id: string }>().id
  const otherMediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      mediaTypeId: otherTypeId,
      identifier: 'ASSIGN-OTHER',
    },
  )

  const created = await requestAssignment(fixture.requester.cookie)
  assertStatus(created, 202, 'create third assignment ticket')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id
  await startTicket(ticketId)
  const missing = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(fixture.mediaManager.cookie),
    payload: {},
  })
  expect(missing.statusCode).toBe(422)
  const mismatch = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(fixture.mediaManager.cookie),
    payload: { mediaId: otherMediaId },
  })
  expect(mismatch.statusCode).toBe(422)
})

it('resuelve una sola vez un tiquet con dos resoluciones simultáneas', async () => {
  const firstMediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'ASSIGN-CONCURRENT-A' },
  )
  const secondMediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'ASSIGN-CONCURRENT-B' },
  )
  const created = await requestAssignment(fixture.requester.cookie)
  assertStatus(created, 202, 'create concurrent assignment ticket')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id
  await startTicket(ticketId)

  const lock = await holdTicketLock(ticketId)
  const resolve = (mediaId: string) =>
    fixture.ctx.app.inject({
      method: 'POST',
      url: `/api/tickets/${ticketId}/resolve`,
      headers: cookieHeaders(fixture.mediaManager.cookie),
      payload: { mediaId },
    })
  const responsesPromise = Promise.all([
    resolve(firstMediaId),
    resolve(secondMediaId),
  ])
  await new Promise((resolve) => setTimeout(resolve, 200))
  lock.release()
  await lock.transaction
  const responses = await responsesPromise
  expect(responses.map((response) => response.statusCode).sort()).toEqual([
    200, 409,
  ])

  const statuses = await Promise.all(
    [firstMediaId, secondMediaId].map(async (mediaId) => {
      const response = await fixture.ctx.app.inject({
        method: 'GET',
        url: `/api/access-media/${mediaId}`,
        headers: cookieHeaders(fixture.adminCookie),
      })
      return response.json<{ status: string }>().status
    }),
  )
  expect(statuses.filter((status) => status === 'assigned')).toHaveLength(1)
  expect(statuses.filter((status) => status === 'available')).toHaveLength(1)
})

it('permite resolver sin cambio un tiquet de asignación', async () => {
  const created = await requestAssignment(fixture.requester.cookie)
  assertStatus(created, 202, 'create assignment ticket for no change')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id
  await startTicket(ticketId)
  const before = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${fixture.personId}/media`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  const beforeIds = before
    .json<{ items: Array<{ id: string }> }>()
    .items.map((item) => item.id)
  const resolved = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(fixture.mediaManager.cookie),
    payload: { outcome: 'no_change' },
  })
  assertStatus(resolved, 200, 'resolve assignment without change')
  expect(resolved.json<{ resolutionOutcome: string }>().resolutionOutcome).toBe(
    'no_change',
  )
  const after = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${fixture.personId}/media`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  expect(
    after.json<{ items: Array<{ id: string }> }>().items.map((item) => item.id),
  ).toEqual(beforeIds)
})

it('impide solicitar asignación para una persona inactiva', async () => {
  await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${fixture.personId}/block`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  try {
    const response = await requestAssignment(fixture.requester.cookie)
    expect(response.statusCode).toBe(409)
  } finally {
    await fixture.ctx.app.inject({
      method: 'POST',
      url: `/api/personnel/${fixture.personId}/unblock`,
      headers: cookieHeaders(fixture.adminCookie),
    })
  }
})

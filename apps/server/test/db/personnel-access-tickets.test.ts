import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  actionRequest,
  closeActionTickets,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import { createPerson, personPayload } from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

const accessPayload = (fixture: ActionTicketsFixture) => ({
  floorAccess: [
    {
      mediaTypeId: fixture.base.mediaTypeId,
      floorIds: [fixture.base.floorId],
    },
  ],
  specialAccess: [
    {
      mediaTypeId: fixture.base.mediaTypeId,
      specialAccessIds: [fixture.base.specialAccessId],
    },
  ],
})

type AccessBody = {
  floorAccess: Array<{ floorId: string; mediaTypeId: string }>
  specialAccesses: Array<{ specialAccessId: string }>
}

async function getPerson(id: string) {
  const response = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${id}`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(response, 200, 'get person')
  return response.json<{
    position: string
    floorAccess: AccessBody['floorAccess']
    specialAccesses: AccessBody['specialAccesses']
  }>()
}

async function listEmails(search: string) {
  const response = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/personnel?search=${encodeURIComponent(search)}&page=1&pageSize=20`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(response, 200, 'list personnel')
  return response
    .json<{ items: Array<{ email: string | null }> }>()
    .items.map((item) => item.email)
}

async function startAndResolve(
  ticketId: string,
  payload: Record<string, unknown>,
) {
  const started = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(fixture.personnelManager.cookie),
  })
  assertStatus(started, 200, 'start ticket')
  const resolved = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(fixture.personnelManager.cookie),
    payload,
  })
  assertStatus(resolved, 200, 'resolve ticket')
  return resolved
}

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

it('crea un tiquet de alta con accesos y los aplica al resolver', async () => {
  const { base, requester } = fixture
  const response = await actionRequest(fixture, requester.cookie, 'creation', {
    data: {
      ...personPayload(base, { email: 'tiquet.alta@example.com' }),
      access: accessPayload(fixture),
    },
  })
  assertStatus(response, 202, 'create creation ticket with access')
  const ticket = response.json<{
    ticket: { id: string; requestData: { access?: unknown } }
  }>().ticket
  expect(ticket.requestData.access).toEqual(accessPayload(fixture))
  expect(await listEmails('tiquet.alta@example.com')).not.toContain(
    'tiquet.alta@example.com',
  )

  const resolved = await startAndResolve(ticket.id, { outcome: 'created' })
  const personId = resolved.json<{
    resolutionData: { personId: string }
  }>().resolutionData.personId
  const person = await getPerson(personId)
  expect(person.floorAccess[0]?.floorId).toBe(base.floorId)
  expect(person.specialAccesses[0]?.specialAccessId).toBe(base.specialAccessId)
})

it('permite ajustar datos y accesos al resolver un alta', async () => {
  const { base, requester } = fixture
  const response = await actionRequest(fixture, requester.cookie, 'creation', {
    data: {
      ...personPayload(base, { email: 'tiquet.ajuste@example.com' }),
      access: accessPayload(fixture),
    },
  })
  assertStatus(response, 202, 'create creation ticket to adjust')
  const ticketId = response.json<{ ticket: { id: string } }>().ticket.id
  const adjustedAccess = { floorAccess: [], specialAccess: [] }
  const resolved = await startAndResolve(ticketId, {
    outcome: 'created',
    changes: {
      ...personPayload(base, {
        email: 'tiquet.ajuste@example.com',
        position: 'Jefa',
      }),
      access: adjustedAccess,
    },
  })
  const personId = resolved.json<{
    resolutionData: { personId: string }
  }>().resolutionData.personId
  const person = await getPerson(personId)
  expect(person.position).toBe('Jefa')
  expect(person.floorAccess).toHaveLength(0)
})

it('resuelve una modificación combinada y conserva el acceso si changes no lo trae', async () => {
  const { ctx, base, adminCookie, requester, personnelManager } = fixture
  const personId = await createPerson(ctx, adminCookie, base, {
    email: 'tiquet.modificacion@example.com',
  })
  const patch = await actionRequest(fixture, requester.cookie, 'modification', {
    personId,
    data: { position: 'Supervisora', access: accessPayload(fixture) },
  })
  assertStatus(patch, 202, 'modification ticket with data and access')
  const ticket = patch.json<{
    ticket: { id: string; requestData: Record<string, unknown> }
  }>().ticket
  expect(ticket.requestData.position).toBe('Supervisora')
  expect(ticket.requestData.access).toEqual(accessPayload(fixture))

  const started = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/start`,
    headers: cookieHeaders(personnelManager.cookie),
  })
  assertStatus(started, 200, 'start modification')
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: {
      outcome: 'updated',
      changes: { position: 'Otra' },
    },
  })
  assertStatus(resolved, 200, 'resolve modification with partial changes')
  const person = await getPerson(personId)
  expect(person.position).toBe('Otra')
  expect(person.floorAccess[0]?.floorId).toBe(base.floorId)
  expect(person.specialAccesses[0]?.specialAccessId).toBe(base.specialAccessId)
})

it('advierte solo cuando datos y accesos solicitados ya están aplicados', async () => {
  const { ctx, base, adminCookie, requester } = fixture
  const personId = await createPerson(ctx, adminCookie, base, {
    email: 'tiquet.aviso@example.com',
  })
  const access = accessPayload(fixture)
  const created = await actionRequest(
    fixture,
    requester.cookie,
    'modification',
    {
      personId,
      data: { position: 'Coordinadora', access },
    },
  )
  assertStatus(created, 202, 'create combined modification ticket')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id

  await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(adminCookie),
    payload: { position: 'Coordinadora' },
  })
  const pending = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticketId}`,
    headers: cookieHeaders(requester.cookie),
  })
  const pendingWarnings = pending.json<{ warnings: string[] }>().warnings
  expect(
    pendingWarnings.some((warning) => warning.includes('ya están aplicados')),
  ).toBe(false)

  const applied = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(adminCookie),
    payload: { access },
  })
  assertStatus(applied, 200, 'apply access directly')
  const done = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticketId}`,
    headers: cookieHeaders(requester.cookie),
  })
  const doneWarnings = done.json<{ warnings: string[] }>().warnings
  expect(
    doneWarnings.some((warning) => warning.includes('ya están aplicados')),
  ).toBe(true)
})

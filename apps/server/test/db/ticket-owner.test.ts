import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import {
  closeActionTickets,
  createTicketFromAction,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'

type Owner = { id: string; cookie: string }

async function createOwner(
  fixture: ActionTicketsFixture,
  email: string,
  roleName: string,
): Promise<Owner> {
  return createScopedUser(fixture.ctx, fixture.adminCookie, {
    email,
    password: 'contraseña-owner-segura',
    roleName,
    capabilities: [
      'tickets.attend',
      'tickets.view',
      'personnel.manage',
      'personnel.view',
      'media.view',
    ],
    scopeEntries: [{ kind: 'location', id: fixture.base.buildingId }],
  })
}

async function startBlockTicket(
  fixture: ActionTicketsFixture,
  owner: Owner,
): Promise<string> {
  const ticket = await createTicketFromAction(
    fixture,
    fixture.requester.cookie,
    'block',
    { personId: fixture.personId },
  )
  const started = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/start`,
    headers: cookieHeaders(owner.cookie),
  })
  assertStatus(started, 200, 'start by owner')
  return ticket.id
}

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

it('da prioridad al 403 del responsable aunque la transición sea inválida', async () => {
  const { ctx, adminCookie, personId, requester, personnelManager } = fixture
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
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: { outcome: 'blocked' },
  })
  assertStatus(resolved, 200, 'resolve owner ticket')
  const foreignPause = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/pause`,
    headers: cookieHeaders(adminCookie),
    payload: { reason: 'Intento ajeno tardío' },
  })
  expect(foreignPause.statusCode).toBe(403)
  const ownerPause = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/pause`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: { reason: 'Intento propietario tardío' },
  })
  expect(ownerPause.statusCode).toBe(409)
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

it('permite relevar el tiquet si el responsable fue desactivado', async () => {
  const { ctx, adminCookie } = fixture
  const owner = await createOwner(
    fixture,
    'owner-desactivado@example.com',
    'Dueño desactivación',
  )
  const ticketId = await startBlockTicket(fixture, owner)
  const deactivated = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/users/${owner.id}`,
    headers: cookieHeaders(adminCookie),
    payload: { isActive: false },
  })
  assertStatus(deactivated, 200, 'deactivate owner')
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: { outcome: 'blocked' },
  })
  assertStatus(resolved, 200, 'takeover resolve after deactivation')
  expect(
    resolved.json<{ attendingById: string | null }>().attendingById,
  ).not.toBe(owner.id)
})

it('permite relevar si el responsable perdió la capacidad', async () => {
  const { ctx, adminCookie } = fixture
  const owner = await createOwner(
    fixture,
    'owner-sin-capacidad@example.com',
    'Dueño sin capacidad',
  )
  const ticketId = await startBlockTicket(fixture, owner)
  const user = await ctx.app.inject({
    method: 'GET',
    url: `/api/users/${owner.id}`,
    headers: cookieHeaders(adminCookie),
  })
  const roleId = user.json<{ roleId: string }>().roleId
  const updated = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/roles/${roleId}`,
    headers: cookieHeaders(adminCookie),
    payload: { capabilityCodes: ['tickets.attend', 'tickets.view'] },
  })
  assertStatus(updated, 200, 'drop owner module capability')
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: { outcome: 'blocked' },
  })
  assertStatus(resolved, 200, 'takeover resolve after capability loss')
})

it('permite relevar si el responsable perdió el alcance', async () => {
  const { ctx, adminCookie } = fixture
  const owner = await createOwner(
    fixture,
    'owner-sin-alcance@example.com',
    'Dueño sin alcance',
  )
  const ticketId = await startBlockTicket(fixture, owner)
  const cleared = await ctx.app.inject({
    method: 'PUT',
    url: `/api/users/${owner.id}/scope`,
    headers: cookieHeaders(adminCookie),
    payload: { entries: [] },
  })
  assertStatus(cleared, 200, 'clear owner scope')
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: { outcome: 'blocked' },
  })
  assertStatus(resolved, 200, 'takeover resolve after scope loss')
})

import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import {
  actionRequest,
  closeActionTickets,
  createTicketFromAction,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import { createPerson, personPayload } from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

async function createOtherAccess(fixture: ActionTicketsFixture, name: string) {
  const { ctx, adminCookie } = fixture
  const building = await ctx.app.inject({
    method: 'POST',
    url: '/api/buildings',
    headers: cookieHeaders(adminCookie),
    payload: { name: `${name} edificio` },
  })
  assertStatus(building, 201, 'create other building')
  const buildingId = building.json<{ id: string }>().id
  const special = await ctx.app.inject({
    method: 'POST',
    url: '/api/special-accesses',
    headers: cookieHeaders(adminCookie),
    payload: { buildingId, name },
  })
  assertStatus(special, 201, 'create other special access')
  return { buildingId, specialId: special.json<{ id: string }>().id }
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

async function getPerson(id: string) {
  const response = await fixture.ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${id}`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(response, 200, 'get person')
  return response.json<{
    position: string
    specialAccesses: Array<{ specialAccessId: string }>
  }>()
}

async function createScopeUsers(
  baseBuildingId: string,
  otherBuildingId: string,
) {
  const { ctx, adminCookie } = fixture
  const requester = await createScopedUser(ctx, adminCookie, {
    email: 'requester.both.scope@example.com',
    password: 'contraseña-scope-2',
    roleName: 'Solicitante dos alcances',
    capabilities: ['tickets.create', 'tickets.view', 'personnel.view'],
    scopeEntries: [
      { kind: 'location', id: baseBuildingId },
      { kind: 'location', id: otherBuildingId },
    ],
  })
  const resolver = await createScopedUser(ctx, adminCookie, {
    email: 'resolver.base.scope@example.com',
    password: 'contraseña-scope-3',
    roleName: 'Resolutor alcance base',
    capabilities: [
      'tickets.attend',
      'tickets.view',
      'personnel.manage',
      'personnel.view',
    ],
    scopeEntries: [{ kind: 'location', id: baseBuildingId }],
  })
  return { requester, resolver }
}

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

it('rechaza un alta con accesos fuera del alcance del solicitante', async () => {
  const { base, requester } = fixture
  const { specialId } = await createOtherAccess(fixture, 'Acceso ajeno alta')
  const email = 'tiquet.fuera.alcance@example.com'
  const response = await actionRequest(fixture, requester.cookie, 'creation', {
    data: {
      ...personPayload(base, { email }),
      access: {
        floorAccess: [],
        specialAccess: [
          { mediaTypeId: base.mediaTypeId, specialAccessIds: [specialId] },
        ],
      },
    },
  })
  assertStatus(response, 404, 'creation ticket with out-of-scope access')
  expect(await personExistsByEmail(email)).toBe(false)
})

it('revierte la modificación si el resolutor no tiene alcance sobre el acceso', async () => {
  const { ctx, base, adminCookie } = fixture
  const { buildingId, specialId } = await createOtherAccess(
    fixture,
    'Acceso ajeno resolutor',
  )
  const { requester, resolver } = await createScopeUsers(
    base.buildingId,
    buildingId,
  )
  const scopeType = await ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(adminCookie),
    payload: {
      name: 'Tipo ambos edificios',
      buildingIds: [base.buildingId, buildingId],
    },
  })
  assertStatus(scopeType, 201, 'create shared scope media type')
  const scopeTypeId = scopeType.json<{ id: string }>().id
  const personId = await createPerson(ctx, adminCookie, base, {
    email: 'resolutor.rollback@example.com',
    position: 'Original',
  })
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'modification',
    {
      personId,
      data: {
        position: 'Cambio solicitado',
        access: {
          floorAccess: [],
          specialAccess: [
            { mediaTypeId: scopeTypeId, specialAccessIds: [specialId] },
          ],
        },
      },
    },
  )
  const started = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/start`,
    headers: cookieHeaders(resolver.cookie),
  })
  assertStatus(started, 200, 'start modification')
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(resolver.cookie),
    payload: { outcome: 'updated' },
  })
  assertStatus(resolved, 404, 'resolve out-of-scope access')
  const person = await getPerson(personId)
  expect(person.position).toBe('Original')
  expect(person.specialAccesses).toHaveLength(0)
})

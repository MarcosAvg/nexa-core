import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  createTicketFromAction,
  postPerson,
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

it('crea alta directa para gestor y tiquet de alta para solicitante', async () => {
  const { ctx, adminCookie, requester } = fixture
  const direct = await postPerson(fixture, adminCookie, {
    firstName: 'Directa',
    lastName: 'Alta',
    email: 'directa.alta@example.com',
  })
  assertStatus(direct, 201, 'direct personnel')
  expect(direct.json<{ result: string }>().result).toBe('direct')
  expect(direct.json<{ id: string }>().id).toBeTruthy()

  const before = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?pageSize=100',
    headers: cookieHeaders(adminCookie),
  })
  const requested = await postPerson(fixture, requester.cookie, {
    firstName: 'Solicitada',
    lastName: 'Alta',
    email: 'solicitada.alta@example.com',
  })
  assertStatus(requested, 202, 'ticket personnel request')
  const body = requested.json<{
    result: string
    ticket: { id: string; type: string; status: string }
  }>()
  expect(body.result).toBe('ticket')
  expect(body.ticket.type).toBe('creation')
  expect(body.ticket.status).toBe('open')

  const after = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?pageSize=100',
    headers: cookieHeaders(adminCookie),
  })
  expect(after.json<{ total: number }>().total).toBe(
    before.json<{ total: number }>().total,
  )
})

it('convierte modificación y bloqueo en tiquets sin mutar a la persona', async () => {
  const { ctx, adminCookie, base, requester } = fixture
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Objetivo',
    lastName: 'Solicitudes',
    email: 'objetivo.solicitudes@example.com',
  })
  const modification = await createTicketFromAction(
    fixture,
    requester.cookie,
    'modification',
    { personId: person, data: { position: 'Supervisor' } },
  )
  expect(modification.type).toBe('modification')
  const personAfter = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${person}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(personAfter.json<{ position: string }>().position).toBe('Guardia')

  const block = await createTicketFromAction(
    fixture,
    requester.cookie,
    'block',
    { personId: person },
  )
  expect(block.type).toBe('block')
})

it('convierte baja y reposición en tiquets sin mutar el inventario', async () => {
  const { ctx, adminCookie, base, requester } = fixture
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Objetivo',
    lastName: 'Reposición',
    email: 'objetivo.reposicion@example.com',
  })
  const termination = await createTicketFromAction(
    fixture,
    requester.cookie,
    'termination',
    { personId: person, data: { mediaAction: 'return' } },
  )
  expect(termination.type).toBe('termination')

  const oldMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'REQ-OLD',
  })
  const newMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'REQ-NEW',
  })
  await assignMedia(ctx, adminCookie, oldMediaId, person)
  const replacement = await createTicketFromAction(
    fixture,
    requester.cookie,
    'replacement',
    {
      personId: person,
      data: {
        oldMediaId,
        replacementMediaId: newMediaId,
        oldMediaAction: 'return',
      },
    },
  )
  expect(replacement.type).toBe('replacement')
  const mediaAfter = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${newMediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(mediaAfter.json<{ status: string }>().status).toBe('available')
})

it('registra reporte de falla como tiquet y conserva el medio', async () => {
  const { ctx, adminCookie, base, viewer, requester } = fixture
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'FAIL-ACTION',
  })
  const denied = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/failure-report`,
    headers: cookieHeaders(viewer.cookie),
    payload: {},
  })
  expect(denied.statusCode).toBe(403)

  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'failure_report',
    { mediaId, data: { description: 'No abre' } },
  )
  expect(ticket.type).toBe('failure_report')
  const media = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(media.json<{ status: string }>().status).toBe('available')
})

it('rechaza datos desconocidos en requestData del tiquet', async () => {
  const { personId, requester } = fixture
  const response = await ctxRequest(fixture, requester.cookie, personId)
  expect(response.statusCode).toBe(400)
})

function ctxRequest(
  fixture: ActionTicketsFixture,
  cookie: string,
  personId: string,
) {
  return fixture.ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(cookie),
    payload: { position: 'Válido', unknownField: true },
  })
}

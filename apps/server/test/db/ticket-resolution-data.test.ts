import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import { personPayload } from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

it('guarda responsable y datos de resolución al crear una persona corregida', async () => {
  const { ctx, adminCookie, base, requester } = fixture
  const created = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(requester.cookie),
    payload: personPayload(base, {
      firstName: 'Original',
      lastName: 'Solicitud',
      email: 'original.solicitud@example.com',
    }),
  })
  assertStatus(created, 202, 'create creation ticket')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id
  const start = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(start, 200, 'start creation ticket')
  expect(
    start.json<{ attendingById: string | null }>().attendingById,
  ).toBeTruthy()

  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: {
      outcome: 'created',
      changes: personPayload(base, {
        firstName: 'Corregido',
        lastName: 'Solicitud',
        email: 'corregido.solicitud@example.com',
      }),
      note: 'Datos revisados antes del alta',
    },
  })
  assertStatus(resolved, 200, 'resolve creation ticket')
  const body = resolved.json<{
    status: string
    resolutionData: {
      personId?: string
      note?: string
    }
  }>()
  expect(body.status).toBe('resolved')
  expect(body.resolutionData.personId).toBeTruthy()
  expect(body.resolutionData.note).toBe('Datos revisados antes del alta')

  const person = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${body.resolutionData.personId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(person, 200, 'load created person')
  const dto = person.json<{ firstName: string; email: string }>()
  expect(dto.firstName).toBe('Corregido')
  expect(dto.email).toBe('corregido.solicitud@example.com')
})

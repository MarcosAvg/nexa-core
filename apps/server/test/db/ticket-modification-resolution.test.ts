import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  createTicketFromAction,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import { createPerson } from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

it('resuelve una modificación con los datos solicitados si no se envían changes', async () => {
  const { ctx, adminCookie, base, requester } = fixture
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Modificación',
    lastName: 'SinCambios',
    email: 'modificacion.sincambios@example.com',
  })
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'modification',
    { personId: person, data: { position: 'Supervisor' } },
  )
  const started = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/start`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(started, 200, 'start modification')

  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: { outcome: 'updated' },
  })
  assertStatus(resolved, 200, 'resolve modification without changes')
  const detail = resolved.json<{
    status: string
    resolutionData: { changes?: { position?: string } }
  }>()
  expect(detail.status).toBe('resolved')
  expect(detail.resolutionData.changes?.position).toBe('Supervisor')

  const personResponse = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${person}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(personResponse.json<{ position: string }>().position).toBe(
    'Supervisor',
  )
})

it('aplica el payload changes completo corregido al resolver una modificación', async () => {
  const { ctx, adminCookie, base, requester } = fixture
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Modificación',
    lastName: 'Editable',
    email: 'modificacion.editable@example.com',
  })
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'modification',
    {
      personId: person,
      data: { position: 'Supervisora', userId: requester.id },
    },
  )
  const started = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/start`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(started, 200, 'start modification')

  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: {
      outcome: 'updated',
      changes: { position: 'Otra', userId: null },
    },
  })
  assertStatus(resolved, 200, 'resolve modification with corrected changes')

  const personResponse = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${person}`,
    headers: cookieHeaders(adminCookie),
  })
  const detail = personResponse.json<{
    position: string
    userId: string | null
  }>()
  expect(detail.position).toBe('Otra')
  expect(detail.userId).toBeNull()
})

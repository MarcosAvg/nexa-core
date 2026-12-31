import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  createTicketFromAction,
  postPerson,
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

it('deriva el resultado del tipo de tiquet y rechaza uno incompatible', async () => {
  const { ctx, personId, requester, personnelManager } = fixture
  const created = await createTicketFromAction(
    fixture,
    requester.cookie,
    'block',
    { personId },
  )
  await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${created.id}/start`,
    headers: cookieHeaders(personnelManager.cookie),
  })
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${created.id}/resolve`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: {},
  })
  assertStatus(resolved, 200, 'resolve without outcome')
  expect(resolved.json<{ resolutionOutcome: string }>().resolutionOutcome).toBe(
    'blocked',
  )

  const second = await createTicketFromAction(
    fixture,
    requester.cookie,
    'block',
    { personId },
  )
  await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${second.id}/start`,
    headers: cookieHeaders(personnelManager.cookie),
  })
  const invalid = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${second.id}/resolve`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: { outcome: 'repaired' },
  })
  expect(invalid.statusCode).toBe(422)
})

it('permite resolver sin cambio un tiquet que no es de falla', async () => {
  const { ctx, adminCookie, requester, personnelManager } = fixture
  const person = await postPerson(fixture, adminCookie)
  assertStatus(person, 201, 'create person for no-change block')
  const personId = person.json<{ id: string }>().id
  const created = await createTicketFromAction(
    fixture,
    requester.cookie,
    'block',
    { personId },
  )
  await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${created.id}/start`,
    headers: cookieHeaders(personnelManager.cookie),
  })
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${created.id}/resolve`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: { outcome: 'no_change' },
  })
  assertStatus(resolved, 200, 'resolve non-failure without change')
  expect(resolved.json<{ resolutionOutcome: string }>().resolutionOutcome).toBe(
    'no_change',
  )
  const loaded = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(
    loaded.json<{ administrativeStatus: string }>().administrativeStatus,
  ).toBe('active')
})

it('exige elegir el resultado de un reporte de falla', async () => {
  const { ctx, adminCookie, base, requester, mediaManager } = fixture
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'OUTCOME-FAIL-REQUIRED',
  })
  const created = await createTicketFromAction(
    fixture,
    requester.cookie,
    'failure_report',
    { mediaId },
  )
  await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${created.id}/start`,
    headers: cookieHeaders(mediaManager.cookie),
  })

  const missing = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${created.id}/resolve`,
    headers: cookieHeaders(mediaManager.cookie),
    payload: {},
  })
  expect(missing.statusCode).toBe(422)

  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${created.id}/resolve`,
    headers: cookieHeaders(mediaManager.cookie),
    payload: { outcome: 'repaired' },
  })
  assertStatus(resolved, 200, 'resolve failure with explicit outcome')
  expect(resolved.json<{ resolutionOutcome: string }>().resolutionOutcome).toBe(
    'repaired',
  )
})

it('exige coherencia entre resultado de falla y medio de reposición', async () => {
  const { ctx, adminCookie, base, requester, mediaManager } = fixture
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'OUTCOME-FAIL',
  })
  const created = await createTicketFromAction(
    fixture,
    requester.cookie,
    'failure_report',
    { mediaId },
  )
  await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${created.id}/start`,
    headers: cookieHeaders(mediaManager.cookie),
  })
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${created.id}/resolve`,
    headers: cookieHeaders(mediaManager.cookie),
    payload: { outcome: 'no_change' },
  })
  assertStatus(resolved, 200, 'resolve failure without change')
  expect(resolved.json<{ resolutionOutcome: string }>().resolutionOutcome).toBe(
    'no_change',
  )

  const createdTwo = await createTicketFromAction(
    fixture,
    requester.cookie,
    'failure_report',
    { mediaId },
  )
  await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${createdTwo.id}/start`,
    headers: cookieHeaders(mediaManager.cookie),
  })
  const inconsistent = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${createdTwo.id}/resolve`,
    headers: cookieHeaders(mediaManager.cookie),
    payload: { outcome: 'replaced' },
  })
  expect(inconsistent.statusCode).toBe(422)
})

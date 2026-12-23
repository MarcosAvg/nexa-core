import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'

let fixture: ActionTicketsFixture

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

it('avisa cuando ya existe un tiquet abierto del mismo tipo y destino', async () => {
  const { ctx, personId, requester } = fixture
  const payload = {
    type: 'block',
    targetPersonId: personId,
  }
  const first = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/block`,
    headers: cookieHeaders(requester.cookie),
  })
  assertStatus(first, 202, 'first block ticket')
  const firstId = first.json<{ ticket: { id: string } }>().ticket.id
  expect(first.json<{ duplicates: unknown[] }>().duplicates).toHaveLength(0)

  const second = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/block`,
    headers: cookieHeaders(requester.cookie),
    payload,
  })
  assertStatus(second, 202, 'second block ticket')
  const duplicates = second.json<{
    duplicates: Array<{ id: string; status: string }>
  }>().duplicates
  expect(duplicates).toHaveLength(1)
  expect(duplicates[0]?.id).toBe(firstId)
})

it('avisa si el cambio ya está aplicado y permite resolver sin cambio', async () => {
  const { ctx, adminCookie, personId, requester } = fixture
  const created = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/block`,
    headers: cookieHeaders(requester.cookie),
  })
  assertStatus(created, 202, 'create block ticket')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id

  const directBlock = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/block`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(directBlock, 200, 'direct block')

  const detail = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticketId}`,
    headers: cookieHeaders(requester.cookie),
  })
  const warnings = detail.json<{ warnings: string[] }>().warnings
  expect(warnings.some((warning) => warning.includes('bloqueada'))).toBe(true)

  const start = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(start, 200, 'start ticket')
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: { outcome: 'blocked', note: 'Ya estaba bloqueada' },
  })
  assertStatus(resolved, 200, 'resolve already applied')
  expect(
    resolved.json<{ resolutionData: { alreadyApplied?: boolean } }>()
      .resolutionData.alreadyApplied,
  ).toBe(true)
  expect(resolved.json<{ warnings: string[] }>().warnings).toHaveLength(0)
})

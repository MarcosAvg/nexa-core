import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  createTicketFromAction,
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

it('resume métricas por estado, tipo y tiempo dentro del alcance', async () => {
  const { ctx, adminCookie, personId, requester, personnelManager } = fixture
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'block',
    { personId },
  )
  const openMetrics = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/metrics',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(openMetrics, 200, 'open metrics')
  const open = openMetrics.json<{
    byStatus: Record<string, number>
    byType: Record<string, number>
    avgActiveAgeSeconds: number | null
  }>()
  expect(open.byStatus.open ?? 0).toBeGreaterThanOrEqual(1)
  expect(open.byType.block ?? 0).toBeGreaterThanOrEqual(1)
  expect(open.avgActiveAgeSeconds).not.toBeNull()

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
  assertStatus(resolved, 200, 'resolve ticket')
  const resolvedMetrics = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/metrics',
    headers: cookieHeaders(adminCookie),
  })
  const metrics = resolvedMetrics.json<{
    byStatus: Record<string, number>
    avgResolutionSeconds: number | null
  }>()
  expect(metrics.byStatus.resolved ?? 0).toBeGreaterThanOrEqual(1)
  expect(metrics.avgResolutionSeconds).not.toBeNull()

  const viewerMetrics = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/metrics',
    headers: cookieHeaders(fixture.viewer.cookie),
  })
  expect(viewerMetrics.statusCode).toBe(200)
})

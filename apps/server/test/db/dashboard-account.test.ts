import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import {
  closeDashboardFixture,
  setupDashboardFixture,
  type DashboardFixture,
} from './dashboard-fixtures.js'

let fixture: DashboardFixture

async function createBlockTicket(personId: string): Promise<string> {
  const response = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/block`,
    headers: cookieHeaders(fixture.requester.cookie),
  })
  assertStatus(response, 202, 'create block ticket')
  return response.json<{ ticket: { id: string } }>().ticket.id
}

async function dashboard<T>(path: string, cookie: string) {
  const response = await fixture.ctx.app.inject({
    method: 'GET',
    url: path,
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, `GET ${path}`)
  return response.json<T>()
}

beforeAll(async () => {
  fixture = await setupDashboardFixture()
  await createBlockTicket(fixture.p5)
  const ticketB = await createBlockTicket(fixture.p6)
  const started = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketB}/start`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(started, 200, 'start ticket B')
})

afterAll(async () => {
  await closeDashboardFixture(fixture)
})

it('separa las métricas generales de la actividad de la cuenta', async () => {
  const admin = await dashboard<{
    total: number
    active: { inProgress: number }
    mine: {
      requested: { total: number; recent: unknown[] }
      attending: { active: number; inProgress: number }
    }
  }>('/api/dashboard/tickets', fixture.adminCookie)
  expect(admin.total).toBe(2)
  expect(admin.active.inProgress).toBe(1)
  expect(admin.mine.requested.total).toBe(0)
  expect(admin.mine.requested.recent).toEqual([])
  expect(admin.mine.attending).toMatchObject({ active: 1, inProgress: 1 })

  const requester = await dashboard<{
    total: number
    mine: {
      requested: {
        total: number
        active: number
        byStatus: Record<string, number>
        recent: Array<{ id: string }>
      }
      attending: { active: number }
    }
  }>('/api/dashboard/tickets', fixture.requester.cookie)
  expect(requester.total).toBe(2)
  expect(requester.mine.requested.total).toBe(2)
  expect(requester.mine.requested.active).toBe(2)
  expect(requester.mine.requested.byStatus).toMatchObject({
    open: 1,
    in_progress: 1,
  })
  expect(requester.mine.requested.recent).toHaveLength(2)
  expect(requester.mine.attending.active).toBe(0)
})

it('filtra tiquets solicitados por mí', async () => {
  const own = await fixture.ctx.app.inject({
    method: 'GET',
    url: '/api/tickets?requested=me&pageSize=20',
    headers: cookieHeaders(fixture.requester.cookie),
  })
  assertStatus(own, 200, 'requester own tickets')
  const ownItems = own.json<{
    items: Array<{ requesterId: string }>
  }>().items
  expect(ownItems).toHaveLength(2)
  expect(
    ownItems.every((item) => item.requesterId === fixture.requester.id),
  ).toBe(true)

  const adminOwn = await fixture.ctx.app.inject({
    method: 'GET',
    url: '/api/tickets?requested=me&pageSize=20',
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(adminOwn, 200, 'admin own tickets')
  expect(adminOwn.json<{ items: unknown[] }>().items).toHaveLength(0)
})

it('expone el resumen diario de acceso provisional con su capacidad', async () => {
  const { ctx, adminCookie, base } = fixture
  const mediaOnly = await createScopedUser(ctx, adminCookie, {
    email: 'dash-provisional-denied@example.com',
    password: 'contraseña-dash-7',
    roleName: 'Sin acceso provisional dash',
    capabilities: ['media.view'],
  })
  const denied = await ctx.app.inject({
    method: 'GET',
    url: '/api/dashboard/provisional',
    headers: cookieHeaders(mediaOnly.cookie),
  })
  expect(denied.statusCode).toBe(403)
  const viewer = await createScopedUser(ctx, adminCookie, {
    email: 'dash-provisional@example.com',
    password: 'contraseña-dash-6',
    roleName: 'Acceso provisional dash',
    capabilities: ['provisional_access.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const data = await dashboard<{
    date: string
    total: number
    uniquePeople: number
    recent: unknown[]
  }>('/api/dashboard/provisional', viewer.cookie)
  expect(data.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(data.total).toBe(0)
  expect(data.uniquePeople).toBe(0)
  expect(data.recent).toEqual([])
})

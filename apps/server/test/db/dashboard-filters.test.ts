import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import {
  closeDashboardFixture,
  setupDashboardFixture,
  type DashboardFixture,
} from './dashboard-fixtures.js'

let fixture: DashboardFixture
let ticketA: string
let ticketB: string

async function dashboard<T>(path: string, cookie?: string) {
  const response = await fixture.ctx.app.inject({
    method: 'GET',
    url: path,
    headers: cookie
      ? cookieHeaders(cookie)
      : cookieHeaders(fixture.adminCookie),
  })
  assertStatus(response, 200, `GET ${path}`)
  return response.json<T>()
}

beforeAll(async () => {
  fixture = await setupDashboardFixture()
  const createTicket = async (personId: string) => {
    const response = await fixture.ctx.app.inject({
      method: 'POST',
      url: `/api/personnel/${personId}/block`,
      headers: cookieHeaders(fixture.requester.cookie),
    })
    assertStatus(response, 202, 'create block ticket')
    return response.json<{ ticket: { id: string } }>().ticket.id
  }
  ticketA = await createTicket(fixture.p5)
  ticketB = await createTicket(fixture.p6)
})

afterAll(async () => {
  await closeDashboardFixture(fixture)
})

it('filtra personal por edificio, piso, unidad, estado y situación', async () => {
  const { base, buildingB, floorB, unitB } = fixture
  const byBuilding = await dashboard<{
    total: number
    byBuilding: Array<{ buildingId: string }>
  }>(`/api/dashboard/personnel?buildingId=${buildingB}`)
  expect(byBuilding.total).toBe(1)
  expect(byBuilding.byBuilding.map((item) => item.buildingId)).toEqual([
    buildingB,
  ])

  const byFloor = await dashboard<{ total: number }>(
    `/api/dashboard/personnel?floorId=${base.floorId}`,
  )
  expect(byFloor.total).toBe(5)
  const byUnit = await dashboard<{ total: number }>(
    `/api/dashboard/personnel?organizationalUnitId=${unitB}`,
  )
  expect(byUnit.total).toBe(1)

  const blocked = await dashboard<{
    total: number
    byAdministrativeStatus: Record<string, number>
  }>(
    `/api/dashboard/personnel?buildingId=${base.buildingId}&administrativeStatus=blocked`,
  )
  expect(blocked.total).toBe(1)
  expect(blocked.byAdministrativeStatus.blocked).toBe(1)

  const complete = await dashboard<{
    total: number
    byAccessSituation: Record<string, number>
  }>('/api/dashboard/personnel?accessSituation=complete')
  expect(complete.total).toBe(1)
  expect(complete.byAccessSituation.complete).toBe(1)
  expect(complete.byAccessSituation.withoutAccess).toBe(0)

  const partial = await dashboard<{ total: number }>(
    '/api/dashboard/personnel?accessSituation=partial',
  )
  expect(partial.total).toBe(0)
  const byBuildingBefore = await dashboard<{ total: number }>(
    `/api/dashboard/personnel?buildingId=${base.buildingId}`,
  )
  expect(byBuildingBefore.total).toBe(5)
  const floorBResult = await dashboard<{ total: number }>(
    `/api/dashboard/personnel?floorId=${floorB}`,
  )
  expect(floorBResult.total).toBe(1)
})

it('filtra medios por tipo en stock, cobertura y pendientes', async () => {
  const { base, mediaTypeB } = fixture
  const filtered = await dashboard<{
    stock: Record<string, number>
    byType: Array<{
      mediaTypeId: string
      available: number
      assigned: number
      delivered: number
    }>
    pendingDeliveries: Record<string, number>
  }>(`/api/dashboard/media?mediaTypeId=${base.mediaTypeId}`)
  expect(filtered.stock).toEqual({
    available: 1,
    assigned: 2,
    delivered: 1,
    blocked: 0,
    retired: 0,
    total: 4,
  })
  expect(filtered.byType.map((item) => item.mediaTypeId)).toEqual([
    base.mediaTypeId,
  ])
  expect(filtered.pendingDeliveries).toEqual({
    total: 2,
    pendingProgramming: 0,
    pendingResponsiva: 2,
  })

  const north = await dashboard<{
    stock: { total: number }
    byType: Array<{ mediaTypeId: string }>
    pendingDeliveries: { total: number }
  }>(`/api/dashboard/media?mediaTypeId=${mediaTypeB}`)
  expect(north.stock.total).toBe(1)
  expect(north.byType.map((item) => item.mediaTypeId)).toEqual([mediaTypeB])
  expect(north.pendingDeliveries.total).toBe(0)
})

it('filtra tiquets por estado, tipo y antigüedad', async () => {
  const open = await dashboard<{
    total: number
    byStatus: Record<string, number>
    active: { open: number; aging: Record<string, number> }
  }>('/api/dashboard/tickets?status=open')
  expect(open.total).toBe(2)
  expect(open.byStatus.open).toBe(2)
  expect(open.active.open).toBe(2)
  expect(open.active.aging.underOneDay).toBe(2)

  const block = await dashboard<{
    total: number
    byType: Record<string, number>
  }>('/api/dashboard/tickets?type=block')
  expect(block.total).toBe(2)
  expect(block.byType.block).toBe(2)
  const emptyType = await dashboard<{ total: number }>(
    '/api/dashboard/tickets?type=creation',
  )
  expect(emptyType.total).toBe(0)
  const recent = await dashboard<{ total: number }>(
    '/api/dashboard/tickets?activeAge=under_1d',
  )
  expect(recent.total).toBe(2)
  const old = await dashboard<{ total: number }>(
    '/api/dashboard/tickets?activeAge=over_7d',
  )
  expect(old.total).toBe(0)
})

it('filtra tiquets resueltos por resultado y en atención por estado', async () => {
  for (const [action, payload] of [
    ['start', {}],
    ['resolve', { outcome: 'blocked' }],
  ] as const) {
    const response = await fixture.ctx.app.inject({
      method: 'POST',
      url: `/api/tickets/${ticketA}/${action}`,
      headers: cookieHeaders(fixture.adminCookie),
      payload,
    })
    assertStatus(response, 200, `${action} ticket A`)
  }
  const byOutcome = await dashboard<{
    total: number
    byStatus: Record<string, number>
    byOutcome: Record<string, number>
    avgResolutionSeconds: number | null
  }>('/api/dashboard/tickets?outcome=blocked')
  expect(byOutcome.total).toBe(1)
  expect(byOutcome.byStatus.resolved).toBe(1)
  expect(byOutcome.byOutcome.blocked).toBe(1)
  expect(byOutcome.avgResolutionSeconds).not.toBeNull()

  const startB = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketB}/start`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(startB, 200, 'start ticket B')
  const inProgress = await dashboard<{
    total: number
    active: { inProgress: number; mine: number }
  }>('/api/dashboard/tickets?status=in_progress')
  expect(inProgress.total).toBe(1)
  expect(inProgress.active).toMatchObject({ inProgress: 1, mine: 1 })
})

it('combina filtros con el alcance del usuario', async () => {
  const { ctx, adminCookie, base, buildingB, mediaTypeB } = fixture
  const scopedPersonnel = await createScopedUser(ctx, adminCookie, {
    email: 'dash-filter-personnel@example.com',
    password: 'contraseña-dash-6',
    roleName: 'Personal filtros',
    capabilities: ['personnel.view'],
    scopeEntries: [{ kind: 'location', id: buildingB }],
  })
  const outside = await dashboard<{ total: number }>(
    `/api/dashboard/personnel?buildingId=${base.buildingId}`,
    scopedPersonnel.cookie,
  )
  expect(outside.total).toBe(0)
  const inside = await dashboard<{ total: number }>(
    `/api/dashboard/personnel?buildingId=${buildingB}`,
    scopedPersonnel.cookie,
  )
  expect(inside.total).toBe(1)

  const scopedMedia = await createScopedUser(ctx, adminCookie, {
    email: 'dash-filter-media@example.com',
    password: 'contraseña-dash-7',
    roleName: 'Medios filtros',
    capabilities: ['media.view'],
    scopeEntries: [{ kind: 'location', id: buildingB }],
  })
  const outsideMedia = await dashboard<{
    stock: { total: number }
    byType: unknown[]
  }>(`/api/dashboard/media?mediaTypeId=${base.mediaTypeId}`, scopedMedia.cookie)
  expect(outsideMedia.stock.total).toBe(0)
  expect(outsideMedia.byType).toEqual([])
  const insideMedia = await dashboard<{ stock: { total: number } }>(
    `/api/dashboard/media?mediaTypeId=${mediaTypeB}`,
    scopedMedia.cookie,
  )
  expect(insideMedia.stock.total).toBe(1)

  const scopedTickets = await createScopedUser(ctx, adminCookie, {
    email: 'dash-filter-tickets@example.com',
    password: 'contraseña-dash-8',
    roleName: 'Tiquets filtros',
    capabilities: ['tickets.view'],
    scopeEntries: [{ kind: 'location', id: buildingB }],
  })
  const noTickets = await dashboard<{ total: number }>(
    '/api/dashboard/tickets?status=open',
    scopedTickets.cookie,
  )
  expect(noTickets.total).toBe(0)
})

it('rechaza filtros inválidos', async () => {
  const badBuilding = await fixture.ctx.app.inject({
    method: 'GET',
    url: '/api/dashboard/personnel?buildingId=no-es-uuid',
    headers: cookieHeaders(fixture.adminCookie),
  })
  expect(badBuilding.statusCode).toBe(400)
  const badStatus = await fixture.ctx.app.inject({
    method: 'GET',
    url: '/api/dashboard/tickets?status=inventado',
    headers: cookieHeaders(fixture.adminCookie),
  })
  expect(badStatus.statusCode).toBe(400)
})

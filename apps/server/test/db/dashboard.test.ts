import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import {
  assignMedia,
  createMedia,
  createPerson,
  setPersonAccess,
  uploadResponsiva,
} from './api-domain-helpers.js'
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

it('resume personal por estado, situación, edificio, piso y unidad', async () => {
  const data = await dashboard<{
    total: number
    byAdministrativeStatus: Record<string, number>
    byAccessSituation: Record<string, number>
    byBuilding: Array<{ buildingId: string; total: number }>
    byFloor: Array<{ floorId: string; total: number }>
    byUnit: Array<{ unitId: string; total: number }>
    unitsByBuilding: Array<{ buildingId: string; units: unknown[] }>
  }>('/api/dashboard/personnel')

  expect(data.total).toBe(6)
  expect(data.byAdministrativeStatus).toEqual({
    active: 5,
    blocked: 1,
    terminated: 0,
  })
  expect(data.byAccessSituation).toEqual({
    withoutAccess: 4,
    partial: 0,
    complete: 1,
    inProcess: 3,
  })
  const { base, buildingB } = fixture
  expect(
    data.byBuilding.find((item) => item.buildingId === base.buildingId)?.total,
  ).toBe(5)
  expect(
    data.byBuilding.find((item) => item.buildingId === buildingB)?.total,
  ).toBe(1)
  expect(
    data.byFloor.find((item) => item.floorId === base.floorId)?.total,
  ).toBe(5)
  expect(
    data.byUnit.find((item) => item.unitId === base.orgUnitId)?.total,
  ).toBe(5)
  expect(
    data.unitsByBuilding.find((item) => item.buildingId === buildingB)?.units,
  ).toHaveLength(1)
})

it('resume stock, cobertura por tipo y pendientes de entrega', async () => {
  const data = await dashboard<{
    stock: Record<string, number>
    byType: Array<{
      mediaTypeId: string
      available: number
      assigned: number
      delivered: number
      requiredPeople: number
      readyPeople: number
    }>
    pendingDeliveries: Record<string, number>
  }>('/api/dashboard/media')
  const { base, mediaTypeB } = fixture

  expect(data.stock).toEqual({
    available: 2,
    assigned: 3,
    delivered: 1,
    blocked: 0,
    retired: 0,
    total: 6,
  })
  expect(
    data.byType.find((item) => item.mediaTypeId === base.mediaTypeId),
  ).toMatchObject({
    available: 1,
    assigned: 2,
    delivered: 1,
    requiredPeople: 1,
    readyPeople: 1,
  })
  expect(
    data.byType.find((item) => item.mediaTypeId === mediaTypeB),
  ).toMatchObject({ available: 1, requiredPeople: 0, readyPeople: 0 })
  expect(data.pendingDeliveries).toEqual({
    total: 3,
    pendingProgramming: 1,
    pendingResponsiva: 2,
  })
})

it('resume tiquets por estado, tipo, resultado, antigüedad y responsable', async () => {
  const initial = await dashboard<{
    byStatus: Record<string, number>
    byType: Record<string, number>
    active: { open: number; aging: Record<string, number> }
  }>('/api/dashboard/tickets')
  expect(initial.byStatus.open).toBe(2)
  expect(initial.byType.block).toBe(2)
  expect(initial.active.open).toBe(2)
  expect(initial.active.aging.underOneDay).toBe(2)

  const resolve = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketA}/start`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(resolve, 200, 'start ticket A')
  const resolved = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketA}/resolve`,
    headers: cookieHeaders(fixture.adminCookie),
    payload: { outcome: 'blocked' },
  })
  assertStatus(resolved, 200, 'resolve ticket A')
  const afterResolve = await dashboard<{
    byStatus: Record<string, number>
    byOutcome: Record<string, number>
    avgResolutionSeconds: number | null
  }>('/api/dashboard/tickets')
  expect(afterResolve.byStatus.resolved).toBe(1)
  expect(afterResolve.byOutcome.blocked).toBe(1)
  expect(afterResolve.avgResolutionSeconds).not.toBeNull()

  const started = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketB}/start`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(started, 200, 'start ticket B')
  const inProgress = await dashboard<{
    active: { open: number; inProgress: number }
    mine: { attending: { active: number; inProgress: number; paused: number } }
  }>('/api/dashboard/tickets')
  expect(inProgress.active).toMatchObject({ open: 0, inProgress: 1 })
  expect(inProgress.mine.attending).toMatchObject({
    active: 1,
    inProgress: 1,
  })
})

it('aplica alcance a personal, medios y tiquets', async () => {
  const { ctx, adminCookie, buildingB, unitB, mediaTypeB } = fixture
  const scopedPersonnel = await createScopedUser(ctx, adminCookie, {
    email: 'dash-personnel-scope@example.com',
    password: 'contraseña-dash-2',
    roleName: 'Personal norte',
    capabilities: ['personnel.view'],
    scopeEntries: [{ kind: 'location', id: buildingB }],
  })
  const personnel = await dashboard<{
    total: number
    byBuilding: Array<{ buildingId: string }>
    byUnit: Array<{ unitId: string }>
    unitsByBuilding: Array<{ buildingId: string }>
  }>('/api/dashboard/personnel', scopedPersonnel.cookie)
  expect(personnel.total).toBe(1)
  expect(personnel.byBuilding.map((item) => item.buildingId)).toEqual([
    buildingB,
  ])
  expect(personnel.byUnit.map((item) => item.unitId)).toEqual([unitB])
  expect(personnel.unitsByBuilding.map((item) => item.buildingId)).toEqual([
    buildingB,
  ])

  const scopedMedia = await createScopedUser(ctx, adminCookie, {
    email: 'dash-media-scope@example.com',
    password: 'contraseña-dash-3',
    roleName: 'Medios norte',
    capabilities: ['media.view'],
    scopeEntries: [{ kind: 'location', id: buildingB }],
  })
  const media = await dashboard<{
    stock: { total: number }
    byType: Array<{ mediaTypeId: string }>
    pendingDeliveries: { total: number }
  }>('/api/dashboard/media', scopedMedia.cookie)
  expect(media.stock.total).toBe(1)
  expect(media.byType.map((item) => item.mediaTypeId)).toEqual([mediaTypeB])
  expect(media.pendingDeliveries.total).toBe(0)

  const scopedTickets = await createScopedUser(ctx, adminCookie, {
    email: 'dash-tickets-scope@example.com',
    password: 'contraseña-dash-4',
    roleName: 'Tiquets norte',
    capabilities: ['tickets.view'],
    scopeEntries: [{ kind: 'location', id: buildingB }],
  })
  const tickets = await dashboard<{
    total: number
    byStatus: Record<string, number>
  }>('/api/dashboard/tickets', scopedTickets.cookie)
  expect(tickets.total).toBe(0)
  expect(tickets.byStatus.resolved ?? 0).toBe(0)
})

it('cuenta accesos especiales como tipos requeridos', async () => {
  const { ctx, adminCookie, base } = fixture
  type Summary = {
    total: number
    byAdministrativeStatus: {
      active: number
      blocked: number
      terminated: number
    }
    byAccessSituation: {
      withoutAccess: number
      partial: number
      complete: number
      inProcess: number
    }
  }
  const before = await dashboard<Summary>('/api/dashboard/personnel')
  const personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Siete',
    email: 'siete@example.com',
  })
  await setPersonAccess(ctx, adminCookie, personId, {
    floorAccess: [],
    specialAccess: [
      {
        mediaTypeId: base.mediaTypeId,
        specialAccessIds: [base.specialAccessId],
      },
    ],
  })
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'DASH-ESP-1',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, personId)
  await uploadResponsiva(ctx, adminCookie, assignmentId)
  const after = await dashboard<Summary>('/api/dashboard/personnel')
  expect(after.total).toBe(before.total + 1)
  expect(after.byAdministrativeStatus.active).toBe(
    before.byAdministrativeStatus.active + 1,
  )
  expect(after.byAccessSituation.complete).toBe(
    before.byAccessSituation.complete + 1,
  )
  expect(after.byAccessSituation.withoutAccess).toBe(
    before.byAccessSituation.withoutAccess,
  )
})

it('rechaza cada bloque sin su capacidad', async () => {
  const { ctx, adminCookie } = fixture
  const mediaViewer = await createScopedUser(ctx, adminCookie, {
    email: 'dash-media-only@example.com',
    password: 'contraseña-dash-5',
    roleName: 'Solo medios',
    capabilities: ['media.view'],
  })
  for (const path of ['/api/dashboard/personnel', '/api/dashboard/tickets']) {
    const response = await ctx.app.inject({
      method: 'GET',
      url: path,
      headers: cookieHeaders(mediaViewer.cookie),
    })
    expect(response.statusCode).toBe(403)
  }
  const media = await ctx.app.inject({
    method: 'GET',
    url: '/api/dashboard/media',
    headers: cookieHeaders(mediaViewer.cookie),
  })
  expect(media.statusCode).toBe(200)
  const anonymous = await ctx.app.inject({
    method: 'GET',
    url: '/api/dashboard/personnel',
  })
  expect(anonymous.statusCode).toBe(401)
})

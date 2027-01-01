import { sql } from 'drizzle-orm'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

export type Growth = {
  startDate: string
  endDate: string
  minCreatedDate: string | null
  totals: {
    initial: number
    final: number
    increment: number
    percent: number | null
  }
  byUnit: Array<{
    id: string
    name: string
    initial: number
    final: number
    increment: number
    percent: number | null
    buildings: string[]
  }>
  byBuilding: Array<{
    id: string
    name: string
    initial: number
    final: number
    increment: number
    percent: number | null
  }>
  byFloor: Array<{
    buildingId: string
    buildingName: string
    floorId: string
    floorName: string
    initial: number
    final: number
    increment: number
    percent: number | null
  }>
}

export type GrowthFixture = {
  ctx: TestContext
  adminCookie: string
  base: BaseStructure
  north: {
    buildingId: string
    floorId: string
    orgUnitId: string
    mediaTypeId: string
  }
  anaId: string
  betoId: string
  carlaId: string
  doraId: string
}

let ctxRef: TestContext
let adminRef: string

async function postId(
  cookie: string,
  url: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const response = await ctxRef.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(cookie),
    payload,
  })
  assertStatus(response, 201, url)
  return response.json<{ id: string }>().id
}

async function createNorthStructure() {
  const buildingId = await postId(adminRef, '/api/buildings', {
    name: 'Edificio Norte',
  })
  const orgUnitId = await postId(adminRef, '/api/organizational-units', {
    name: 'Operaciones Norte',
  })
  const floorId = await postId(adminRef, '/api/floors', {
    buildingId,
    name: 'Piso Norte',
  })
  const mediaTypeId = await postId(adminRef, '/api/media-types', {
    name: 'Credencial Norte',
    buildingIds: [buildingId],
  })
  return { buildingId, floorId, orgUnitId, mediaTypeId }
}

async function setCreatedAt(personId: string, value: string): Promise<void> {
  await ctxRef.db.execute(sql`
    update public.personnel
    set created_at = ${value}::timestamptz
    where id = ${personId}
  `)
}

async function seedGrowthMedia(input: {
  ctx: TestContext
  adminCookie: string
  base: BaseStructure
  north: GrowthFixture['north']
  ids: { anaId: string; betoId: string; carlaId: string }
}) {
  const { ctx, adminCookie, base, north, ids } = input
  const baseMedia = await createMedia(ctx, adminCookie, base, {
    identifier: 'GROW-BASE-1',
  })
  await assignMedia(ctx, adminCookie, baseMedia, ids.anaId)
  const northMedia = await createMedia(ctx, adminCookie, base, {
    identifier: 'GROW-NORTE-1',
    mediaTypeId: north.mediaTypeId,
  })
  await assignMedia(ctx, adminCookie, northMedia, ids.betoId)
  const endedMedia = await createMedia(ctx, adminCookie, base, {
    identifier: 'GROW-BASE-2',
  })
  const ended = await assignMedia(ctx, adminCookie, endedMedia, ids.carlaId)
  const returned = await ctx.app.inject({
    method: 'POST',
    url: `/api/assignments/${ended}/return`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(returned, 200, 'return assignment')
}

async function setTimeline(
  ctx: TestContext,
  adminCookie: string,
  ids: { anaId: string; betoId: string; carlaId: string; doraId: string },
) {
  await setCreatedAt(ids.anaId, '2025-01-10T18:00:00Z')
  await setCreatedAt(ids.betoId, '2025-02-01T05:30:00Z')
  await setCreatedAt(ids.carlaId, '2025-03-01T05:30:00Z')
  await setCreatedAt(ids.doraId, '2025-03-01T18:00:00Z')
  const block = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${ids.doraId}/block`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(block, 200, 'block Dora')
  const settings = await ctx.app.inject({
    method: 'PUT',
    url: '/api/instance-settings',
    headers: cookieHeaders(adminCookie),
    payload: { timezone: 'America/Monterrey' },
  })
  assertStatus(settings, 200, 'set timezone')
}

async function seedGrowthFixture(
  ctx: TestContext,
  adminCookie: string,
): Promise<GrowthFixture> {
  const base = await createBaseStructure(ctx, adminCookie)
  const north = await createNorthStructure()
  const anaId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Ana',
    lastName: 'Base',
  })
  const betoId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Beto',
    lastName: 'Norte',
    buildingId: north.buildingId,
    baseFloorId: north.floorId,
    organizationalUnitId: north.orgUnitId,
  })
  const carlaId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Carla',
    lastName: 'Baja',
  })
  const doraId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Dora',
    lastName: 'Fuera',
  })
  await seedGrowthMedia({
    ctx,
    adminCookie,
    base,
    north,
    ids: { anaId, betoId, carlaId },
  })
  await setTimeline(ctx, adminCookie, { anaId, betoId, carlaId, doraId })
  return { ctx, adminCookie, base, north, anaId, betoId, carlaId, doraId }
}

export async function setupGrowthFixture(): Promise<GrowthFixture> {
  const ctx = await prepareTestDatabase()
  const adminCookie = await setupAdmin(ctx)
  ctxRef = ctx
  adminRef = adminCookie
  return seedGrowthFixture(ctx, adminCookie)
}

export async function getGrowth(
  ctx: TestContext,
  adminCookie: string,
  path: string,
  cookie = adminCookie,
): Promise<{ status: number; data: Growth }> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: path,
    headers: cookieHeaders(cookie),
  })
  return {
    status: response.statusCode,
    data: response.json<Growth>(),
  }
}

export function todayInMonterrey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Monterrey',
  }).format(new Date())
}

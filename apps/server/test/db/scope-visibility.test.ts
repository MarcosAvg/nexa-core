import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  setupAdmin,
} from './api-helpers.js'
import {
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let otherUnitId: string
let otherBuildingId: string
let otherTypeId: string
let inPersonId: string
let outPersonId: string
let inMediaId: string
let outMediaId: string
let availableMediaId: string
let otherMediaId: string
let inTicketId: string
let outTicketId: string
let availableTicketId: string

async function postId(url: string, payload: Record<string, unknown>) {
  const response = await ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(adminCookie),
    payload,
  })
  assertStatus(response, 201, `POST ${url}`)
  return response.json<{ id: string }>().id
}

async function failureTicket(mediaId: string): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/failure-report`,
    headers: cookieHeaders(adminCookie),
    payload: { description: 'Falla de prueba' },
  })
  assertStatus(response, 202, 'create failure ticket')
  return response.json<{ ticket: { id: string } }>().ticket.id
}

async function listIds(cookie: string, url: string) {
  const response = await ctx.app.inject({
    method: 'GET',
    url,
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, `GET ${url}`)
  return response
    .json<{ items: Array<{ id: string }> }>()
    .items.map((i) => i.id)
}

async function combinedViewer(suffix: string) {
  return createScopedUser(ctx, adminCookie, {
    email: `scope-combined-${suffix}@example.com`,
    password: `contraseña-scope-vis-${suffix}`,
    roleName: `Alcance combinado visibilidad ${suffix}`,
    capabilities: [
      'personnel.view',
      'media.view',
      'tickets.view',
      'tickets.create',
      'catalogs.view',
    ],
    scopeEntries: [
      { kind: 'location', id: base.buildingId },
      { kind: 'organizational', id: base.orgUnitId },
    ],
  })
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-scope-visibility-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  otherBuildingId = await postId('/api/buildings', { name: 'Edificio ajeno' })
  otherUnitId = await postId('/api/organizational-units', {
    name: 'Unidad ajena',
  })
  otherTypeId = await postId('/api/media-types', {
    name: 'Tipo ajeno',
    buildingIds: [otherBuildingId],
  })
  inPersonId = await createPerson(ctx, adminCookie, base, {
    email: 'scope-in@example.com',
  })
  outPersonId = await createPerson(ctx, adminCookie, base, {
    email: 'scope-out@example.com',
    organizationalUnitId: otherUnitId,
  })
  inMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'SCOPE-IN',
  })
  outMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'SCOPE-OUT',
  })
  availableMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'SCOPE-AVAILABLE',
  })
  otherMediaId = await createMedia(ctx, adminCookie, base, {
    mediaTypeId: otherTypeId,
    identifier: 'SCOPE-OTHER',
  })
  await assignMedia(ctx, adminCookie, inMediaId, inPersonId)
  await assignMedia(ctx, adminCookie, outMediaId, outPersonId)
  inTicketId = await failureTicket(inMediaId)
  outTicketId = await failureTicket(outMediaId)
  availableTicketId = await failureTicket(availableMediaId)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('limita personal, medios y tiquets de medios al alcance combinado', async () => {
  const viewer = await combinedViewer('1')
  expect(await listIds(viewer.cookie, '/api/personnel?pageSize=100')).toEqual([
    inPersonId,
  ])
  expect(
    await listIds(viewer.cookie, '/api/access-media?pageSize=100'),
  ).toEqual([inMediaId])
  expect(await listIds(viewer.cookie, '/api/tickets?pageSize=100')).toEqual([
    inTicketId,
  ])
  const hideMedia = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${outMediaId}`,
    headers: cookieHeaders(viewer.cookie),
  })
  expect(hideMedia.statusCode).toBe(404)
  const hideTicket = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${outTicketId}`,
    headers: cookieHeaders(viewer.cookie),
  })
  expect(hideTicket.statusCode).toBe(404)
  const hideAvailableTicket = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${availableTicketId}`,
    headers: cookieHeaders(viewer.cookie),
  })
  expect(hideAvailableTicket.statusCode).toBe(404)
})

it('filtra tipos, opciones de acceso y opciones de tiquet por alcance', async () => {
  const viewer = await combinedViewer('2')
  const scopedTypes = await listIds(viewer.cookie, '/api/media-types')
  expect(scopedTypes).toContain(base.mediaTypeId)
  expect(scopedTypes).not.toContain(otherTypeId)
  expect(await listIds(viewer.cookie, '/api/access-media/types')).toEqual([
    base.mediaTypeId,
  ])
  const accessOptions = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel/access-options',
    headers: cookieHeaders(viewer.cookie),
  })
  const accessTypeIds = accessOptions
    .json<{ mediaTypes: Array<{ id: string }> }>()
    .mediaTypes.map((type) => type.id)
  expect(accessTypeIds).toEqual([base.mediaTypeId])
  const options = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/options',
    headers: cookieHeaders(viewer.cookie),
  })
  assertStatus(options, 200, 'ticket options')
  const body = options.json<{
    people: Array<{ id: string }>
    media: Array<{ id: string }>
    mediaTypes: Array<{ id: string }>
  }>()
  expect(body.people.map((item) => item.id)).toEqual([inPersonId])
  expect(body.media.map((item) => item.id)).toEqual([inMediaId])
  expect(body.mediaTypes.map((item) => item.id)).toEqual([base.mediaTypeId])
  expect(otherMediaId).toBeTruthy()
})

it('mantiene medios disponibles para alcance solo de ubicación', async () => {
  const locationViewer = await createScopedUser(ctx, adminCookie, {
    email: 'scope-location@example.com',
    password: 'contraseña-scope-vis-2',
    roleName: 'Alcance ubicación visibilidad',
    capabilities: ['media.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const ids = await listIds(
    locationViewer.cookie,
    '/api/access-media?pageSize=100',
  )
  expect(ids).toContain(inMediaId)
  expect(ids).toContain(outMediaId)
  expect(ids).toContain(availableMediaId)
  expect(ids).not.toContain(otherMediaId)
})

it('restringe la escritura de tipos de medio al alcance de sus edificios', async () => {
  const catalogManager = await createScopedUser(ctx, adminCookie, {
    email: 'scope-catalogs@example.com',
    password: 'contraseña-scope-vis-3',
    roleName: 'Catálogos alcance visibilidad',
    capabilities: ['catalogs.manage'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const updateForeign = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${otherTypeId}`,
    headers: cookieHeaders(catalogManager.cookie),
    payload: { name: 'Intento ajeno' },
  })
  expect(updateForeign.statusCode).toBe(404)
  const createMixed = await ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(catalogManager.cookie),
    payload: {
      name: 'Tipo mixto',
      buildingIds: [base.buildingId, otherBuildingId],
    },
  })
  expect(createMixed.statusCode).toBe(404)
  const createOwn = await ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(catalogManager.cookie),
    payload: { name: 'Tipo propio', buildingIds: [base.buildingId] },
  })
  expect(createOwn.statusCode).toBe(201)
})

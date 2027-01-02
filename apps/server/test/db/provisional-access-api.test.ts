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
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'
import {
  configureReferenceMediaTypes,
  createBuildingWithFloor,
  createEntry,
  createMediaForType,
  createMediaTypeForBuilding,
  createOrgUnit,
  defaultReasonId,
  postNoBody,
} from './provisional-access-fixtures.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let reasonId: string

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-provisional-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  reasonId = await defaultReasonId(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

async function getBuildings(cookie = adminCookie) {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/buildings',
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'list buildings')
  return response.json<{
    items: Array<{ id: string; referenceMediaTypeIds: string[] }>
  }>().items
}

async function entryStatus(
  personId: string,
  buildingId: string,
  floorId: string,
) {
  const response = await createEntry(ctx, adminCookie, {
    personId,
    buildingId,
    floorId,
    reasonId,
  })
  assertStatus(response, 201, 'create entry')
  return response.json<{ statusAtRegistration: string }>().statusAtRegistration
}

it('guarda medios de referencia por edificio y valida que apliquen', async () => {
  await configureReferenceMediaTypes(ctx, adminCookie, base.buildingId, [
    base.mediaTypeId,
  ])
  let building = (await getBuildings()).find((b) => b.id === base.buildingId)
  expect(building?.referenceMediaTypeIds).toEqual([base.mediaTypeId])

  const invalid = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/buildings/${base.buildingId}`,
    headers: cookieHeaders(adminCookie),
    payload: {
      referenceMediaTypeIds: ['00000000-0000-4000-8000-000000000001'],
    },
  })
  expect(invalid.statusCode).toBe(422)

  const typeUpdate = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${base.mediaTypeId}`,
    headers: cookieHeaders(adminCookie),
    payload: { buildingIds: [base.buildingId] },
  })
  assertStatus(typeUpdate, 200, 'update media type buildings')
  building = (await getBuildings()).find((b) => b.id === base.buildingId)
  expect(building?.referenceMediaTypeIds).toEqual([base.mediaTypeId])

  const options = await ctx.app.inject({
    method: 'GET',
    url: '/api/structure/media-type-options',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(options, 200, 'media type options')
  expect(
    options
      .json<{ items: Array<{ id: string }> }>()
      .items.some((item) => item.id === base.mediaTypeId),
  ).toBe(true)
})

it('calcula el estado al registrar con el ciclo de vida del medio', async () => {
  const location = await createBuildingWithFloor(
    ctx,
    adminCookie,
    'Provisional',
  )
  const typeId = await createMediaTypeForBuilding(
    ctx,
    adminCookie,
    location.buildingId,
    { name: 'KONE', requiresProgramming: true },
  )
  await configureReferenceMediaTypes(ctx, adminCookie, location.buildingId, [
    typeId,
  ])
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Luis',
    lastName: 'Soto',
    email: 'luis@example.com',
  })
  expect(await entryStatus(person, location.buildingId, location.floorId)).toBe(
    'without_media',
  )
  const mediaId = await createMediaForType(ctx, adminCookie, typeId, 'KONE-1')
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, person)
  expect(await entryStatus(person, location.buildingId, location.floorId)).toBe(
    'in_process',
  )
  await postNoBody(ctx, adminCookie, `/api/assignments/${assignmentId}/program`)
  expect(await entryStatus(person, location.buildingId, location.floorId)).toBe(
    'pending_delivery',
  )
  await postNoBody(ctx, adminCookie, `/api/assignments/${assignmentId}/deliver`)
  expect(await entryStatus(person, location.buildingId, location.floorId)).toBe(
    'delivered',
  )
})

it('rechaza edificios sin medio de referencia', async () => {
  const location = await createBuildingWithFloor(ctx, adminCookie, 'Sin medio')
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Eva',
    lastName: 'Díaz',
    email: 'eva@example.com',
  })
  const response = await createEntry(ctx, adminCookie, {
    personId: person,
    buildingId: location.buildingId,
    floorId: location.floorId,
    reasonId,
  })
  expect(response.statusCode).toBe(422)
  expect(response.json()).toMatchObject({
    error: { code: 'building_without_reference_media' },
  })
})

async function createScopedScenario() {
  const other = await createBuildingWithFloor(
    ctx,
    adminCookie,
    'Edificio Norte',
  )
  const otherUnit = await createOrgUnit(ctx, adminCookie, 'Unidad Norte')
  const typePatch = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${base.mediaTypeId}`,
    headers: cookieHeaders(adminCookie),
    payload: { buildingIds: [base.buildingId, other.buildingId] },
  })
  assertStatus(typePatch, 200, 'extend media type buildings')
  await configureReferenceMediaTypes(ctx, adminCookie, other.buildingId, [
    base.mediaTypeId,
  ])
  const otherPerson = await createPerson(ctx, adminCookie, base, {
    firstName: 'Nora',
    lastName: 'Vega',
    email: 'nora@example.com',
    organizationalUnitId: otherUnit,
    buildingId: other.buildingId,
    baseFloorId: other.floorId,
  })
  const otherEntry = await createEntry(ctx, adminCookie, {
    personId: otherPerson,
    buildingId: other.buildingId,
    floorId: other.floorId,
    reasonId,
  })
  assertStatus(otherEntry, 201, 'other building entry')
  const scoped = await createScopedUser(ctx, adminCookie, {
    email: 'registro@example.com',
    password: 'contraseña-segura',
    roleName: 'Registro acceso',
    capabilities: ['provisional_access.view', 'provisional_access.register'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  return { other, scoped, otherEntryId: otherEntry.json<{ id: string }>().id }
}

it('filtra registros y escrituras por alcance de edificio', async () => {
  await configureReferenceMediaTypes(ctx, adminCookie, base.buildingId, [
    base.mediaTypeId,
  ])
  const { other, scoped, otherEntryId } = await createScopedScenario()
  const ownPerson = await createPerson(ctx, adminCookie, base, {
    firstName: 'Aldo',
    lastName: 'Ruiz',
    email: 'aldo@example.com',
  })
  const own = await createEntry(ctx, scoped.cookie, {
    personId: ownPerson,
    buildingId: base.buildingId,
    floorId: base.floorId,
    reasonId,
  })
  assertStatus(own, 201, 'own building entry')
  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/provisional-access/entries',
    headers: cookieHeaders(scoped.cookie),
  })
  assertStatus(list, 200, 'scoped list')
  const ids = list
    .json<{ items: Array<{ id: string }> }>()
    .items.map((i) => i.id)
  expect(ids).toContain(own.json<{ id: string }>().id)
  expect(ids).not.toContain(otherEntryId)
  const out = await createEntry(ctx, scoped.cookie, {
    personId: ownPerson,
    buildingId: other.buildingId,
    floorId: other.floorId,
    reasonId,
  })
  expect(out.statusCode).toBe(404)
})

it('exige capacidades específicas para cada operación', async () => {
  const scoped = await createScopedUser(ctx, adminCookie, {
    email: 'alcance@example.com',
    password: 'contraseña-segura',
    roleName: 'Solo registro',
    capabilities: ['provisional_access.view', 'provisional_access.register'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Rita',
    lastName: 'Luna',
    email: 'rita@example.com',
  })
  const own = await createEntry(ctx, scoped.cookie, {
    personId: person,
    buildingId: base.buildingId,
    floorId: base.floorId,
    reasonId,
  })
  assertStatus(own, 201, 'entry with register')
  const patch = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/provisional-access/entries/${own.json<{ id: string }>().id}`,
    headers: cookieHeaders(scoped.cookie),
    payload: { comments: 'no permitido' },
  })
  expect(patch.statusCode).toBe(403)
  const noCaps = await createScopedUser(ctx, adminCookie, {
    email: 'sinpermiso@example.com',
    password: 'contraseña-segura',
    roleName: 'Sin permisos',
    capabilities: [],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  for (const url of [
    '/api/provisional-access/entries',
    '/api/provisional-access/metrics',
    '/api/provisional-access/entries/export',
    '/api/provisional-access/reasons',
  ]) {
    const response = await ctx.app.inject({
      method: 'GET',
      url,
      headers: cookieHeaders(noCaps.cookie),
    })
    expect(response.statusCode).toBe(403)
  }
})

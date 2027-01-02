import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  createBaseStructure,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'
import {
  configureReferenceMediaTypes,
  createBuildingWithFloor,
  createEntry,
  createExternalEntry,
  createOrgUnit,
  createPass,
  defaultReasonId,
  scanPass,
} from './provisional-access-fixtures.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let reasonId: string

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-provisional-location-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  reasonId = await defaultReasonId(ctx, adminCookie)
  await configureReferenceMediaTypes(ctx, adminCookie, base.buildingId, [
    base.mediaTypeId,
  ])
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

async function createFloor(buildingId: string, name: string): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/floors',
    headers: cookieHeaders(adminCookie),
    payload: { buildingId, name },
  })
  assertStatus(response, 201, 'create floor')
  return response.json<{ id: string }>().id
}

async function patchEntry(id: string, payload: Record<string, unknown>) {
  return ctx.app.inject({
    method: 'PATCH',
    url: `/api/provisional-access/entries/${id}`,
    headers: cookieHeaders(adminCookie),
    payload,
  })
}

it('corrige piso de registro interno y rechaza datos externos', async () => {
  const extraFloorId = await createFloor(base.buildingId, 'Piso 2')
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Interna',
    lastName: 'Prueba',
    email: 'interna.prueba@example.com',
  })
  const created = await createEntry(ctx, adminCookie, {
    personId: person,
    buildingId: base.buildingId,
    floorId: base.floorId,
    reasonId,
  })
  assertStatus(created, 201, 'internal entry')
  const id = created.json<{ id: string }>().id
  const updated = await patchEntry(id, { floorId: extraFloorId })
  assertStatus(updated, 200, 'update internal floor')
  expect(updated.json()).toMatchObject({
    floorId: extraFloorId,
    floorName: 'Piso 2',
  })
  const invalid = await patchEntry(id, {
    external: {
      firstName: 'No',
      lastName: 'Permitido',
      organizationalUnitId: base.orgUnitId,
    },
  })
  expect(invalid.statusCode).toBe(422)
})

it('corrige ubicación y datos de una persona externa', async () => {
  const extraFloorId = await createFloor(base.buildingId, 'Piso externo')
  const created = await createExternalEntry(ctx, adminCookie, {
    buildingId: base.buildingId,
    floorId: base.floorId,
    reasonId,
    organizationalUnitId: base.orgUnitId,
    firstName: 'Original',
    lastName: 'Externo',
  })
  assertStatus(created, 201, 'external entry')
  const id = created.json<{ id: string }>().id
  const otherUnit = await createOrgUnit(ctx, adminCookie, 'Unidad nueva')
  const updated = await patchEntry(id, {
    floorId: extraFloorId,
    comments: 'Corregido',
    external: {
      firstName: 'Corregido',
      lastName: 'Visitante',
      employeeNumber: null,
      organizationalUnitId: otherUnit,
    },
  })
  assertStatus(updated, 200, 'update external')
  expect(updated.json()).toMatchObject({
    personId: null,
    personName: 'Corregido Visitante',
    employeeNumber: null,
    organizationalUnitId: otherUnit,
    floorId: extraFloorId,
    floorName: 'Piso externo',
    comments: 'Corregido',
  })
})

it('exige piso válido al escanear un pase temporal', async () => {
  const other = await createBuildingWithFloor(ctx, adminCookie, 'Escaneo otro')
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Pase',
    lastName: 'Piso',
    email: 'pase.piso@example.com',
  })
  const pass = await createPass(ctx, adminCookie, {
    personId: person,
    mediaTypeId: base.mediaTypeId,
    reasonId,
  })
  assertStatus(pass, 201, 'create pass')
  const token = pass.json<{ token: string }>().token
  const wrong = await scanPass(ctx, adminCookie, {
    token,
    buildingId: base.buildingId,
    floorId: other.floorId,
  })
  expect(wrong.statusCode).toBe(422)
  const scanned = await scanPass(ctx, adminCookie, {
    token,
    buildingId: base.buildingId,
    floorId: base.floorId,
  })
  assertStatus(scanned, 201, 'scan pass with floor')
  expect(scanned.json()).toMatchObject({
    floorId: base.floorId,
    floorName: 'Piso 1',
  })
})

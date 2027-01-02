import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import ExcelJS from 'exceljs'
import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  setupAdmin,
} from './api-helpers.js'
import {
  createBaseStructure,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'
import {
  configureReferenceMediaTypes,
  createBuildingWithFloor,
  createExternalEntry,
  createOrgUnit,
  defaultReasonId,
} from './provisional-access-fixtures.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let reasonId: string

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-provisional-external-'))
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

async function getJson<T>(url: string, cookie = adminCookie): Promise<T> {
  const response = await ctx.app.inject({
    method: 'GET',
    url,
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, `GET ${url}`)
  return response.json<T>()
}

it('expone pisos y unidades en opciones y precarga la ubicación', async () => {
  const options = await getJson<{
    buildings: Array<{ id: string; floors: Array<{ id: string }> }>
    organizationalUnits: Array<{ id: string }>
  }>('/api/provisional-access/options')
  expect(
    options.buildings.find((b) => b.id === base.buildingId)?.floors,
  ).toEqual([expect.objectContaining({ id: base.floorId })])
  expect(
    options.organizationalUnits.some((unit) => unit.id === base.orgUnitId),
  ).toBe(true)

  await createPerson(ctx, adminCookie, base, {
    firstName: 'Precarga',
    lastName: 'Persona',
    email: 'precarga@example.com',
  })
  const persons = await getJson<{ items: unknown[] }>(
    '/api/provisional-access/persons?search=Precarga',
  )
  expect(persons.items).toEqual([
    expect.objectContaining({
      firstName: 'Precarga',
      lastName: 'Persona',
      organizationalUnitId: base.orgUnitId,
      buildingId: base.buildingId,
      baseFloorId: base.floorId,
    }),
  ])
})

it('registra persona externa con ubicación completa, unidad y alcance', async () => {
  const created = await createExternalEntry(ctx, adminCookie, {
    buildingId: base.buildingId,
    floorId: base.floorId,
    reasonId,
    organizationalUnitId: base.orgUnitId,
    firstName: 'María',
    lastName: 'Visitante',
  })
  assertStatus(created, 201, 'create external entry')
  expect(created.json()).toMatchObject({
    personId: null,
    personName: 'María Visitante',
    employeeNumber: 'EXT-1',
    organizationalUnitId: base.orgUnitId,
    buildingId: base.buildingId,
    floorId: base.floorId,
    floorName: 'Piso 1',
    statusAtRegistration: 'without_media',
  })
  const personnel = await getJson<{ total: number }>(
    '/api/personnel?search=Visitante',
  )
  expect(personnel.total).toBe(0)
  const list = await getJson<{ total: number }>(
    `/api/provisional-access/entries?search=Mar%C3%ADa&organizationalUnitId=${base.orgUnitId}`,
  )
  expect(list.total).toBe(1)
  const metrics = await getJson<{
    total: number
    uniquePeople: number
    byUnit: Array<{ id: string; count: number }>
    people: Array<{ personName: string }>
  }>('/api/provisional-access/metrics')
  expect(metrics.total).toBe(1)
  expect(metrics.uniquePeople).toBe(1)
  expect(metrics.people[0]?.personName).toBe('María Visitante')
  expect(metrics.byUnit.find((unit) => unit.id === base.orgUnitId)?.count).toBe(
    1,
  )
})

it('exporta piso y persona externa en el detalle', async () => {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/provisional-access/entries/export',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'export')
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Uint8Array.from(response.rawPayload).buffer)
  const detail = workbook.getWorksheet('Detalle')
  const headers = (detail?.getRow(4).values as unknown[]).map(String)
  expect(headers).toContain('Piso')
  const values = detail?.getColumn(1).values.map(String).join(' ')
  expect(values).toContain('María Visitante')
})

it('valida piso, unidad y alcance de persona externa', async () => {
  const other = await createBuildingWithFloor(ctx, adminCookie, 'Otro externo')
  const otherUnit = await createOrgUnit(ctx, adminCookie, 'Unidad externa')
  const payload = {
    buildingId: base.buildingId,
    floorId: base.floorId,
    reasonId,
    organizationalUnitId: base.orgUnitId,
  }
  const wrongFloor = await createExternalEntry(ctx, adminCookie, {
    ...payload,
    floorId: other.floorId,
  })
  expect(wrongFloor.statusCode).toBe(422)
  expect(wrongFloor.json()).toMatchObject({
    error: { code: 'invalid_location' },
  })
  const wrongUnit = await createExternalEntry(ctx, adminCookie, {
    ...payload,
    organizationalUnitId: '00000000-0000-4000-8000-000000000001',
  })
  expect(wrongUnit.statusCode).toBe(404)

  const scoped = await createScopedUser(ctx, adminCookie, {
    email: 'externo@example.com',
    password: 'contraseña-segura',
    roleName: 'Registro externo',
    capabilities: ['provisional_access.view', 'provisional_access.register'],
    scopeEntries: [
      { kind: 'location', id: base.buildingId },
      { kind: 'organizational', id: base.orgUnitId },
    ],
  })
  const options = await getJson<{
    organizationalUnits: Array<{ id: string }>
  }>('/api/provisional-access/options', scoped.cookie)
  const unitIds = options.organizationalUnits.map((unit) => unit.id)
  expect(unitIds).toContain(base.orgUnitId)
  expect(unitIds).not.toContain(otherUnit)
  const outOfScope = await createExternalEntry(ctx, scoped.cookie, {
    ...payload,
    organizationalUnitId: otherUnit,
  })
  expect(outOfScope.statusCode).toBe(404)
  const inScope = await createExternalEntry(ctx, scoped.cookie, {
    ...payload,
    firstName: 'Externo',
    lastName: 'Autorizado',
  })
  assertStatus(inScope, 201, 'scoped external entry')
})

it('muestra todas las unidades a un alcance solo de edificio', async () => {
  const otherUnit = await createOrgUnit(ctx, adminCookie, 'Unidad visible')
  const locationOnly = await createScopedUser(ctx, adminCookie, {
    email: 'soloedificio@example.com',
    password: 'contraseña-segura',
    roleName: 'Solo edificio',
    capabilities: ['provisional_access.register'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const options = await getJson<{
    organizationalUnits: Array<{ id: string }>
  }>('/api/provisional-access/options', locationOnly.cookie)
  expect(
    options.organizationalUnits.some((unit) => unit.id === otherUnit),
  ).toBe(true)
})

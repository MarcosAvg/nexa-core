import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import ExcelJS from 'exceljs'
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
  createEntry,
  createReason,
  defaultReasonId,
} from './provisional-access-fixtures.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let reasonId: string
let secondReasonId: string

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-provisional-export-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  reasonId = await defaultReasonId(ctx, adminCookie)
  secondReasonId = await createReason(ctx, adminCookie, 'Motivo alterno export')
  await configureReferenceMediaTypes(ctx, adminCookie, base.buildingId, [
    base.mediaTypeId,
  ])
  const first = await createPerson(ctx, adminCookie, base, {
    firstName: 'Ana',
    lastName: 'Pérez',
    email: 'ana.export@example.com',
  })
  const second = await createPerson(ctx, adminCookie, base, {
    firstName: 'Luis',
    lastName: 'Soto',
    email: 'luis.export@example.com',
  })
  await createEntry(ctx, adminCookie, {
    personId: first,
    buildingId: base.buildingId,
    floorId: base.floorId,
    reasonId,
  })
  await createEntry(ctx, adminCookie, {
    personId: first,
    buildingId: base.buildingId,
    floorId: base.floorId,
    reasonId: secondReasonId,
    comments: 'Segunda vez',
  })
  await createEntry(ctx, adminCookie, {
    personId: second,
    buildingId: base.buildingId,
    floorId: base.floorId,
    reasonId,
  })
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('expone opciones del módulo y búsqueda de personas', async () => {
  const options = await ctx.app.inject({
    method: 'GET',
    url: '/api/provisional-access/options',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(options, 200, 'options')
  const body = options.json<{
    buildings: Array<{ id: string; referenceMediaTypeIds: string[] }>
    mediaTypes: Array<{ id: string }>
    reasons: Array<{ id: string }>
  }>()
  expect(
    body.buildings.find((b) => b.id === base.buildingId)?.referenceMediaTypeIds,
  ).toEqual([base.mediaTypeId])
  expect(body.mediaTypes.map((t) => t.id)).toContain(base.mediaTypeId)
  expect(body.reasons.length).toBeGreaterThanOrEqual(16)

  const persons = await ctx.app.inject({
    method: 'GET',
    url: '/api/provisional-access/persons?search=Ana',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(persons, 200, 'person lookup')
  const items = persons.json<{ items: Array<{ fullName: string }> }>().items
  expect(items.some((item) => item.fullName === 'Ana Pérez')).toBe(true)
})

it('calcula métricas filtradas y respeta el alcance', async () => {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/provisional-access/metrics?buildingId=${base.buildingId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'metrics')
  const metrics = response.json<{
    total: number
    uniquePeople: number
    recurrent: number
    frequent: number
    topReason: { name: string; count: number } | null
    byReason: Array<{ reasonName: string; count: number }>
    byStatus: Array<{ status: string; count: number }>
    byOperator: Array<{ name: string; count: number }>
    people: Array<{ personName: string; count: number }>
  }>()
  expect(metrics.total).toBe(3)
  expect(metrics.uniquePeople).toBe(2)
  expect(metrics.recurrent).toBe(1)
  expect(metrics.frequent).toBe(0)
  expect(metrics.topReason).toEqual({
    name: 'No se le ha entregado el medio',
    count: 2,
  })
  expect(
    metrics.byStatus.find((s) => s.status === 'without_media')?.count,
  ).toBe(3)
  expect(metrics.byOperator[0]?.count).toBe(3)
  expect(metrics.people[0]).toMatchObject({ personName: 'Ana Pérez', count: 2 })
  expect(metrics.byReason).toHaveLength(2)
})

it('filtra registros por rango de fechas en la zona configurada', async () => {
  const inRange = await ctx.app.inject({
    method: 'GET',
    url: '/api/provisional-access/entries?from=2020-01-01&to=2100-01-01',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(inRange, 200, 'entries in range')
  expect(inRange.json<{ total: number }>().total).toBe(3)

  const outRange = await ctx.app.inject({
    method: 'GET',
    url: '/api/provisional-access/entries?from=2100-02-01',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(outRange, 200, 'entries out of range')
  expect(outRange.json<{ total: number }>().total).toBe(0)
})

it('exporta un libro XLSX con evidencia, reincidencia y detalle', async () => {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/provisional-access/entries/export',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'export')
  expect(response.headers['content-type']).toContain('spreadsheetml')
  expect(response.headers['content-disposition']).toContain(
    'Acceso_Provisional_Nexa',
  )
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Uint8Array.from(response.rawPayload).buffer)
  expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Evidencia',
    'Reincidencia',
    'Detalle',
  ])
  const detail = workbook.getWorksheet('Detalle')
  const reincidence = workbook.getWorksheet('Reincidencia')
  expect(detail?.rowCount).toBe(4 + 3)
  expect(reincidence?.rowCount).toBe(4 + 2)
  expect(detail?.getRow(5).getCell(1).value).toBeTruthy()
})

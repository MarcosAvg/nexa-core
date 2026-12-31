import ExcelJS from 'exceljs'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  createBaseStructure,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'
import { HEADER_ROW } from '../../src/tickets/import/contract.js'

let ctx: TestContext
let adminCookie: string
let base: BaseStructure

function rowValues(sheet: ExcelJS.Worksheet, row: number): string[] {
  return (sheet.getRow(row).values as ExcelJS.CellValue[])
    .slice(1)
    .map((value) =>
      value === null || value === undefined ? '' : String(value),
    )
}

async function postId(url: string, payload: Record<string, unknown>) {
  const response = await ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(adminCookie),
    payload,
  })
  assertStatus(response, 201, url)
  return response.json<{ id: string }>().id
}

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
})

it('genera columnas por edificio y catálogos separados para un tipo multi-edificio', async () => {
  const buildingId = await postId('/api/buildings', { name: 'Edificio Norte' })
  const floorId = await postId('/api/floors', {
    buildingId,
    name: 'Piso A',
  })
  await postId('/api/media-types', {
    name: 'Multiedificio',
    buildingIds: [base.buildingId, buildingId],
    floorIds: [base.floorId, floorId],
  })
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/import/template',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'template')
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Uint8Array.from(response.rawPayload).buffer)
  const altas = workbook.getWorksheet('Altas') as ExcelJS.Worksheet
  const headers = rowValues(altas, HEADER_ROW)
  expect(headers).toContain('Pisos Multiedificio · Edificio Central')
  expect(headers).toContain('Pisos Multiedificio · Edificio Norte')
  const catalogs = workbook.getWorksheet('Catálogos') as ExcelJS.Worksheet
  const values: string[] = []
  catalogs.eachRow((row) =>
    row.eachCell((cell) => values.push(String(cell.value ?? ''))),
  )
  expect(values).toContain('Pisos Multiedificio · Edificio Central')
  expect(values).toContain('Pisos Multiedificio · Edificio Norte')
  expect(values).toContain('Piso A')
})

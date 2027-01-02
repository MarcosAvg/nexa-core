import ExcelJS from 'exceljs'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  createBaseStructure,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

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

async function loadWorkbook(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Uint8Array.from(buffer).buffer)
  return workbook
}

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
})

it('filtra los medios seleccionados en la plantilla y sus catálogos', async () => {
  const secondType = await ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Credencial Extra', buildingIds: [base.buildingId] },
  })
  assertStatus(secondType, 201, 'create second media type')
  const secondTypeId = secondType.json<{ id: string }>().id

  const options = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/import/options',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(options, 200, 'template options')
  expect(
    options
      .json<{ mediaTypes: Array<{ id: string }> }>()
      .mediaTypes.map((type) => type.id),
  ).toEqual(expect.arrayContaining([base.mediaTypeId, secondTypeId]))

  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/import/template?mediaTypeId=${base.mediaTypeId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'filtered template')
  const workbook = await loadWorkbook(response.rawPayload)
  const altas = workbook.getWorksheet('Altas') as ExcelJS.Worksheet
  const headers = rowValues(altas, 4)
  expect(headers).toContain('Pisos Tarjeta RFID · Edificio Central')
  expect(headers).not.toContain('Pisos Credencial Extra · Edificio Central')
  const catalogs = workbook.getWorksheet('Catálogos')
  const names: string[] = []
  catalogs?.eachRow((row) => {
    row.eachCell((cell) => names.push(String(cell.value ?? '')))
  })
  expect(names).toContain('Tarjeta RFID')
  expect(names).not.toContain('Credencial Extra')

  const invalid = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/import/template?mediaTypeId=no-es-uuid',
    headers: cookieHeaders(adminCookie),
  })
  expect(invalid.statusCode).toBe(400)
})

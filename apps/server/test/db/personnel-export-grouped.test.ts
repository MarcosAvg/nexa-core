import type ExcelJS from 'exceljs'
import JSZip from 'jszip'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, createScopedUser, setupAdmin } from './api-helpers.js'
import {
  get,
  loadWorkbook,
  seedFixture,
  sheetValues,
  type FilterExportFixture,
} from './filters-exports-fixtures.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string
let f: FilterExportFixture

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  f = await seedFixture(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
})

async function exportResponse(url: string, cookie = adminCookie) {
  const response = await get(ctx, url, cookie)
  assertStatus(response, 200, `GET ${url}`)
  return response
}

async function exportResponseStatus(url: string): Promise<number> {
  return (await get(ctx, url, adminCookie)).statusCode
}

function dataNames(sheet: ExcelJS.Worksheet): string[] {
  return sheetValues(sheet)
    .slice(4)
    .map((row) => row[0] ?? '')
}

async function zipWorkbookEntries(buffer: Buffer) {
  const archive = await JSZip.loadAsync(buffer)
  const entries = Object.keys(archive.files).filter(
    (name) => !archive.files[name]?.dir && name.endsWith('.xlsx'),
  )
  const result: Array<{ name: string; names: string[] }> = []
  for (const name of entries) {
    const file = archive.file(name)
    if (!file) continue
    const book = await loadWorkbook(await file.async('nodebuffer'))
    const sheet = book.getWorksheet('Personal')
    if (!sheet) throw new Error(`Missing Personal sheet in ${name}`)
    result.push({ name, names: dataNames(sheet) })
  }
  return result
}

it('genera una hoja por unidad con datos y respeta filtros', async () => {
  const response = await exportResponse('/api/personnel/export?group=unit')
  expect(response.headers['content-type']).toContain(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  expect(response.headers['content-disposition']).toContain('Personal_Nexa_')
  const book = await loadWorkbook(response.rawPayload)
  const names = book.worksheets.map((sheet) => sheet.name)
  expect(names).toContain('Dirección General')
  expect(names).toContain('Operaciones Norte')
  expect(names).toHaveLength(2)

  const base = book.getWorksheet('Dirección General')
  const north = book.getWorksheet('Operaciones Norte')
  expect(base).toBeDefined()
  expect(north).toBeDefined()
  const baseValues = sheetValues(base!)
  expect(baseValues[1]?.join(' ')).toContain('Unidad: Dirección General')
  expect(dataNames(base!)).toEqual(expect.arrayContaining(['Ana', 'Carla']))
  expect(dataNames(base!)).not.toContain('Beto')
  expect(dataNames(north!)).toEqual(['Beto'])

  const filtered = await exportResponse(
    `/api/personnel/export?group=unit&buildingId=${f.base.buildingId}`,
  )
  const filteredBook = await loadWorkbook(filtered.rawPayload)
  expect(filteredBook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Dirección General',
  ])
})

it('genera un zip con un libro por unidad y respeta alcance', async () => {
  const response = await exportResponse(
    '/api/personnel/export?group=unit&format=zip',
  )
  expect(response.headers['content-type']).toContain('application/zip')
  expect(response.headers['content-disposition']).toMatch(
    /Personal_Por_Unidad_\d{4}-\d{2}-\d{2}\.zip/,
  )
  const entries = await zipWorkbookEntries(response.rawPayload)
  expect(entries).toHaveLength(2)
  const base = entries.find((entry) => entry.name.includes('Direccion_General'))
  const north = entries.find((entry) =>
    entry.name.includes('Operaciones_Norte'),
  )
  expect(base?.names).toEqual(expect.arrayContaining(['Ana', 'Carla']))
  expect(base?.names).not.toContain('Beto')
  expect(north?.names).toEqual(['Beto'])

  const scoped = await createScopedUser(ctx, adminCookie, {
    email: 'viewer.personnel.zip@example.com',
    password: 'contraseña-export-4',
    roleName: 'Visor personal zip',
    capabilities: ['personnel.view'],
    scopeEntries: [{ kind: 'location', id: f.base.buildingId }],
  })
  const scopedResponse = await exportResponse(
    '/api/personnel/export?group=unit&format=zip',
    scoped.cookie,
  )
  const scopedEntries = await zipWorkbookEntries(scopedResponse.rawPayload)
  expect(scopedEntries).toHaveLength(1)
  expect(scopedEntries[0]?.name).toContain('Direccion_General')
  expect(scopedEntries[0]?.names).not.toContain('Beto')
})

it('rechaza opciones inválidas y capacidades ausentes', async () => {
  const invalid = await get(
    ctx,
    '/api/personnel/export?format=zip',
    adminCookie,
  )
  expect(invalid.statusCode).toBe(400)

  const viewer = await createScopedUser(ctx, adminCookie, {
    email: 'viewer.personnel.denied@example.com',
    password: 'contraseña-export-5',
    roleName: 'Visor sin personal',
    capabilities: ['tickets.view'],
  })
  const denied = await get(
    ctx,
    '/api/personnel/export?group=unit&format=zip',
    viewer.cookie,
  )
  expect(denied.statusCode).toBe(403)
})

it('conserva la exportación sin opciones en una sola hoja', async () => {
  const response = await exportResponse('/api/personnel/export')
  const book = await loadWorkbook(response.rawPayload)
  expect(book.worksheets.map((sheet) => sheet.name)).toEqual(['Personal'])
  expect(book.getWorksheet('Personal')?.getCell('A1').value).toBe('Personal')
})

it('conserva filtros combinados en el zip por unidad', async () => {
  const response = await exportResponse(
    `/api/personnel/export?group=unit&format=zip&buildingId=${f.base.buildingId}&mediaTypeId=${f.base.mediaTypeId}`,
  )
  const entries = await zipWorkbookEntries(response.rawPayload)
  expect(entries).toHaveLength(1)
  expect(entries[0]?.name).toContain('Direccion_General')
  expect(entries[0]?.names).toEqual(['Ana'])
})

it('filtra columnas y resumen de medios seleccionados para exportar', async () => {
  const response = await exportResponse(
    `/api/personnel/export?exportMediaTypeId=${f.base.mediaTypeId}`,
  )
  const book = await loadWorkbook(response.rawPayload)
  const sheet = book.getWorksheet('Personal')
  if (!sheet) throw new Error('Missing Personal sheet')
  const values = sheetValues(sheet)
  const groups = values[2] ?? []
  const headers = values[3] ?? []
  expect(groups).toContain('ACCESO TARJETA RFID')
  expect(groups).not.toContain('ACCESO CREDENCIAL NORTE')
  const summaryColumn = headers.indexOf('Medios asignados')
  expect(summaryColumn).toBeGreaterThanOrEqual(0)
  const beto = values.findIndex((row) => row[0] === 'Beto')
  expect(beto).toBeGreaterThan(3)
  expect(values[beto]?.[summaryColumn]).toBe('Sin medios')

  const grouped = await exportResponse(
    `/api/personnel/export?group=unit&exportMediaTypeId=${f.base.mediaTypeId}`,
  )
  const groupBook = await loadWorkbook(grouped.rawPayload)
  const direct = groupBook.getWorksheet('Dirección General')
  if (!direct) throw new Error('Missing unit sheet')
  expect(sheetValues(direct)[2] ?? []).not.toContain('ACCESO CREDENCIAL NORTE')

  const invalid = await exportResponseStatus(
    `/api/personnel/export?exportMediaTypeId=no-es-uuid`,
  )
  expect(invalid).toBe(400)
})

import JSZip from 'jszip'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus } from './api-helpers.js'
import { loadWorkbook, sheetValues } from './filters-exports-fixtures.js'
import {
  injectUsage,
  preview,
  putSettings,
  setupUsageFixture,
  snapshotCounts,
  workbook,
  type UsageFixture,
} from './media-usage-fixtures.js'

let f: UsageFixture

const HEADERS = [
  'Apellidos',
  'Nombres',
  'No. empleado',
  'Correo',
  'Unidad organizacional',
  'Edificio',
  'Piso base',
  'Estado administrativo',
  'Folio',
  'Estado del medio',
  'Conteo',
  'Días de inactividad',
  'Nivel de uso',
]

beforeAll(async () => {
  f = await setupUsageFixture()
})

afterAll(async () => {
  await f.ctx.close()
})

it('exporta XLSX con directorio, bajo uso y no encontrados', async () => {
  assertStatus(
    await putSettings(f, {
      usageMediaTypeId: f.base.mediaTypeId,
      usageThreshold: 10,
    }),
    200,
    'configure usage',
  )
  const response = await injectUsage(f, '/api/media-usage/export', {
    ...f.usageFile,
    inactivityLimitDate: '2026-01-20',
  })
  assertStatus(response, 200, 'usage export')
  expect(response.headers['content-type']).toContain(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  expect(response.headers['content-disposition']).toMatch(
    /Uso_Tarjeta_RFID_\d{4}-\d{2}-\d{2}\.xlsx/,
  )
  const book = await loadWorkbook(response.rawPayload)
  expect(book.worksheets.map((sheet) => sheet.name)).toEqual([
    'Resumen',
    'Directorio con conteo',
    'Bajo uso',
    'No encontrados',
  ])
  const directory = sheetValues(book.getWorksheet('Directorio con conteo')!)
  expect(directory[3]).toEqual(HEADERS)
  expect(directory.slice(4)).toHaveLength(4)
  expect(directory.slice(4).find((row) => row[8] === 'USE-001')).toEqual([
    'Pérez',
    'Ana',
    'EMP-ANA',
    'ana.uso@example.com',
    'Dirección General',
    'Edificio Central',
    'Piso 1',
    'Activo',
    'USE-001',
    'Asignado',
    '12',
    '19',
    'Moderado',
  ])
  const low = sheetValues(book.getWorksheet('Bajo uso')!)
  expect(low[3]).toEqual(HEADERS)
  expect(low.slice(4).map((row) => row[8])).toEqual(['USE-002'])
  expect(low.slice(4)[0]?.[11]).toBe('15')
  const missing = sheetValues(book.getWorksheet('No encontrados')!)
  expect(missing[3]).toEqual(['Folio', 'Conteo', 'Días de inactividad'])
  expect(missing.slice(4)).toEqual([
    ['NO-EXISTE', '0', '—'],
    ['OTHER-1', '5', '—'],
  ])
})

it('resume indicadores y desglose en la hoja Resumen', async () => {
  const response = await injectUsage(f, '/api/media-usage/export', {
    ...f.usageFile,
    inactivityLimitDate: '2026-01-20',
  })
  assertStatus(response, 200, 'usage export')
  const book = await loadWorkbook(response.rawPayload)
  const summary = sheetValues(book.getWorksheet('Resumen')!)
  expect(summary[3]).toEqual(['Indicador', 'Valor'])
  const indicators = new Map(summary.slice(4).map((row) => [row[0], row[1]]))
  expect(Object.fromEntries(indicators)).toMatchObject({
    Archivo: 'uso.xlsx',
    'Tipo de medio': 'Tarjeta RFID',
    Umbral: '10',
    'Total de filas': '7',
    'Folios únicos': '6',
    Encontrados: '4',
    'No encontrados': '2',
    'Usos totales': '119',
    'Promedio de usos': '29.75',
    'Bajo uso': '1',
    'Sin uso': '1',
    'Unidad: Dirección General': '3',
    'Unidad: Operaciones Norte': '1',
    'Edificio: Edificio Central': '3',
    'Edificio: Edificio Norte': '1',
  })
  expect(summary[1]?.join(' ')).toContain('Umbral: 10')
  expect(summary[1]?.join(' ')).toContain('Inactividad al: 2026-01-20')
})

it('filtra por unidad manteniendo los no encontrados completos', async () => {
  const response = await injectUsage(f, '/api/media-usage/export', {
    ...f.usageFile,
    inactivityLimitDate: '2026-01-20',
    organizationalUnitId: f.north.orgUnitId,
  })
  assertStatus(response, 200, 'usage export filtered')
  const book = await loadWorkbook(response.rawPayload)
  expect(
    sheetValues(book.getWorksheet('Directorio con conteo')!)
      .slice(4)
      .map((row) => row[8]),
  ).toEqual(['USE-002'])
  expect(
    sheetValues(book.getWorksheet('Bajo uso')!)
      .slice(4)
      .map((row) => row[8]),
  ).toEqual(['USE-002'])
  expect(
    sheetValues(book.getWorksheet('No encontrados')!).slice(4),
  ).toHaveLength(2)
  const indicators = new Map(
    sheetValues(book.getWorksheet('Resumen')!)
      .slice(4)
      .map((row) => [row[0], row[1]]),
  )
  expect(indicators.get('Encontrados')).toBe('1')
  expect(indicators.get('Usos totales')).toBe('7')
  expect(indicators.get('No encontrados')).toBe('2')
  expect(indicators.get('Unidad: Operaciones Norte')).toBe('1')
  expect(indicators.get('Unidad: Dirección General')).toBeUndefined()
})

it('exporta ZIP por unidad con un libro por unidad con coincidencias', async () => {
  const response = await injectUsage(f, '/api/media-usage/export/zip', {
    ...f.usageFile,
    inactivityLimitDate: '2026-01-20',
  })
  assertStatus(response, 200, 'usage zip export')
  expect(response.headers['content-type']).toContain('application/zip')
  expect(response.headers['content-disposition']).toMatch(
    /Uso_Tarjeta_RFID_Por_Unidad_\d{4}-\d{2}-\d{2}\.zip/,
  )
  const archive = await JSZip.loadAsync(response.rawPayload)
  const names = Object.keys(archive.files).filter((name) =>
    name.endsWith('.xlsx'),
  )
  expect(names).toHaveLength(2)
  const baseEntry = names.find((name) => name.includes('Direccion_General'))
  const northEntry = names.find((name) => name.includes('Operaciones_Norte'))
  expect(baseEntry).toMatch(
    /^Uso_Tarjeta_RFID_Direccion_General_\d{4}-\d{2}-\d{2}\.xlsx$/,
  )
  expect(northEntry).toMatch(
    /^Uso_Tarjeta_RFID_Operaciones_Norte_\d{4}-\d{2}-\d{2}\.xlsx$/,
  )
  const readBook = async (name: string | undefined) => {
    const file = archive.file(name ?? '')
    if (!file) throw new Error('ZIP entry missing')
    return loadWorkbook(await file.async('nodebuffer'))
  }
  const baseBook = await readBook(baseEntry)
  expect(baseBook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Resumen',
    'Directorio con conteo',
    'Bajo uso',
    'No encontrados',
  ])
  expect(
    sheetValues(baseBook.getWorksheet('Directorio con conteo')!)
      .slice(4)
      .map((row) => row[8]),
  ).toEqual(['USE-003', 'USE-001', 'USE-004'])
  expect(
    sheetValues(baseBook.getWorksheet('No encontrados')!).slice(4),
  ).toHaveLength(2)
  const northBook = await readBook(northEntry)
  expect(
    sheetValues(northBook.getWorksheet('Directorio con conteo')!)
      .slice(4)
      .map((row) => row[8]),
  ).toEqual(['USE-002'])
})

it('rechaza ZIP sin coincidencias y permite preview vacío', async () => {
  const base64 = await workbook([['DESCONOCIDO', 2, '', '']])
  const input = { fileName: 'desconocido.xlsx', fileBase64: base64 }
  const emptyPreview = await preview(f, input)
  expect(emptyPreview.matchedCount).toBe(0)
  expect(emptyPreview.unmatched).toEqual([
    { folio: 'DESCONOCIDO', count: 2, daysInactive: null },
  ])
  const zip = await injectUsage(f, '/api/media-usage/export/zip', input)
  expect(zip.statusCode).toBe(422)
  expect(zip.json<{ error: { code: string } }>().error.code).toBe(
    'no_usage_matches',
  )
})

it('no crea registros ni eventos de auditoría al previsualizar o exportar', async () => {
  const before = await snapshotCounts(f)
  const input = { ...f.usageFile, inactivityLimitDate: '2026-01-20' }
  assertStatus(
    await injectUsage(f, '/api/media-usage/preview', input),
    200,
    'usage preview',
  )
  assertStatus(
    await injectUsage(f, '/api/media-usage/export', input),
    200,
    'usage export',
  )
  assertStatus(
    await injectUsage(f, '/api/media-usage/export/zip', input),
    200,
    'usage zip export',
  )
  expect(await snapshotCounts(f)).toEqual(before)
})

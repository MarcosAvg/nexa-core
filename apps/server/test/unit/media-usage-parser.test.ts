import ExcelJS from 'exceljs'
import { expect, it } from 'vitest'

import { AppError } from '../../src/http/errors.js'
import {
  USAGE_MAX_FILE_BYTES,
  USAGE_MAX_ROWS,
  parseUsageDate,
  parseUsageWorkbook,
  type ParsedUsageFile,
} from '../../src/media-usage/parser.js'

async function workbookBase64(workbook: ExcelJS.Workbook): Promise<string> {
  const data = await workbook.xlsx.writeBuffer()
  return Buffer.from(new Uint8Array(data)).toString('base64')
}

function sheetWithHeaders(headers: string[]): {
  workbook: ExcelJS.Workbook
  sheet: ExcelJS.Worksheet
} {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Uso')
  headers.forEach((header, index) => {
    sheet.getCell(1, index + 1).value = header
  })
  return { workbook, sheet }
}

async function parse(
  workbook: ExcelJS.Workbook,
  extra?: { creationLimitDate?: string; inactivityLimitDate?: string },
): Promise<ParsedUsageFile> {
  return parseUsageWorkbook({
    fileName: 'uso.xlsx',
    fileBase64: await workbookBase64(workbook),
    ...extra,
  })
}

function writeRows(
  sheet: ExcelJS.Worksheet,
  rows: Array<Array<ExcelJS.CellValue>>,
): void {
  rows.forEach((row, rowIndex) => {
    row.forEach((value, colIndex) => {
      sheet.getCell(rowIndex + 2, colIndex + 1).value = value
    })
  })
}

it('lee folios como texto, conserva ceros e ignora filas inválidas', async () => {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Uso Tarjeta')
  sheet.getCell(1, 1).value = 'Conteo de uso'
  sheet.getCell(3, 1).value = 'Folio*'
  sheet.getCell(3, 2).value = 'Conteo*'
  sheet.getCell(3, 3).value = 'Última modificación'
  sheet.getCell(3, 4).value = 'Último registro'
  sheet.getCell(4, 1).value = '00123'
  sheet.getCell(4, 2).value = 4
  sheet.getCell(4, 3).value = '2026-01-10T08:00:00Z'
  sheet.getCell(4, 4).value = '2026-01-05T00:00:00Z'
  sheet.getCell(5, 1).value = 'ABC'
  sheet.getCell(5, 2).value = 'no-numero'
  sheet.getCell(6, 1).value = ''
  sheet.getCell(6, 2).value = 3
  const result = await parse(workbook)
  expect(result.totalRows).toBe(1)
  expect(result.rawEntries).toHaveLength(1)
  expect(result.rawEntries[0]).toMatchObject({
    rowNumber: 4,
    folio: '00123',
    count: 4,
    daysInactive: null,
  })
  expect(result.rawEntries[0]?.modifiedAt?.toISOString()).toBe(
    '2026-01-10T08:00:00.000Z',
  )
  expect(result.rawEntries[0]?.lastUsedAt?.toISOString()).toBe(
    '2026-01-05T00:00:00.000Z',
  )
  expect(result.entries).toEqual([
    { folio: '00123', count: 4, daysInactive: null },
  ])
  expect(result.duplicates).toEqual([])
})

it('busca encabezados normalizados en cualquier hoja', async () => {
  const workbook = new ExcelJS.Workbook()
  workbook.addWorksheet('Notas').getCell(1, 1).value = 'Sin columnas'
  const sheet = workbook.addWorksheet('Datos')
  sheet.getCell(1, 1).value = ' FOLIO * '
  sheet.getCell(1, 2).value = 'conteo*'
  sheet.getCell(1, 3).value = 'CREACIÓN'
  sheet.getCell(1, 4).value = 'Fecha y hora del evento'
  sheet.getCell(2, 1).value = 'T-1'
  sheet.getCell(2, 2).value = '2'
  sheet.getCell(2, 3).value = new Date(Date.UTC(2026, 0, 2))
  sheet.getCell(2, 4).value = 46037
  const result = await parse(workbook)
  expect(result.rawEntries[0]?.folio).toBe('T-1')
  expect(result.rawEntries[0]?.count).toBe(2)
  expect(result.rawEntries[0]?.modifiedAt?.toISOString()).toBe(
    '2026-01-02T00:00:00.000Z',
  )
  expect(result.rawEntries[0]?.lastUsedAt?.toISOString()).toBe(
    '2026-01-15T00:00:00.000Z',
  )
})

it('interpreta fechas de Excel, ISO, dd/mm/yyyy y mm/dd/yyyy', () => {
  const date = new Date('2026-01-15T10:30:00.000Z')
  expect(parseUsageDate(date)?.toISOString()).toBe(date.toISOString())
  expect(parseUsageDate(46037)?.toISOString()).toBe('2026-01-15T00:00:00.000Z')
  expect(parseUsageDate('15/01/2026')?.toISOString()).toBe(
    '2026-01-15T00:00:00.000Z',
  )
  expect(parseUsageDate('01/15/2026')?.toISOString()).toBe(
    '2026-01-15T00:00:00.000Z',
  )
  expect(parseUsageDate('2026-01-15T10:30:00Z')?.toISOString()).toBe(
    date.toISOString(),
  )
  expect(parseUsageDate('31/02/2026')).toBeNull()
  expect(parseUsageDate('texto inválido')).toBeNull()
  expect(parseUsageDate(null)).toBeNull()
})

it('aplica límites de creación e inactividad', async () => {
  const { workbook, sheet } = sheetWithHeaders([
    'Folio',
    'Conteo',
    'Última modificación',
    'Último acceso',
  ])
  writeRows(sheet, [
    ['A', 1, '2026-01-09T12:00:00Z', '2026-01-05T00:00:00Z'],
    ['B', 2, '2026-01-10T12:00:00Z', '2026-01-12T00:00:00Z'],
    ['C', 3, '2026-01-10T00:00:00Z', '2026-01-01T00:00:00Z'],
    ['D', 4, '2026-01-09T00:00:00Z', '2026-01-20T00:00:00Z'],
  ])
  const result = await parse(workbook, {
    creationLimitDate: '2026-01-10',
    inactivityLimitDate: '2026-01-15',
  })
  expect(result.rawEntries.map((entry) => entry.folio)).toEqual(['A', 'C', 'D'])
  expect(result.totalRows).toBe(3)
  const days = result.rawEntries.map((entry) => entry.daysInactive)
  expect(days).toEqual([10, 14, 0])
})

it('agrega duplicados al parsear el libro', async () => {
  const { workbook, sheet } = sheetWithHeaders([
    'Folio',
    'Conteo',
    'Último acceso',
  ])
  writeRows(sheet, [
    ['001', 2, '2026-01-05T00:00:00Z'],
    ['001', 3, '2026-01-10T00:00:00Z'],
    ['002', 7, '2026-01-09T00:00:00Z'],
  ])
  const result = await parse(workbook, { inactivityLimitDate: '2026-01-15' })
  expect(result.totalRows).toBe(3)
  expect(result.entries).toEqual([
    { folio: '001', count: 5, daysInactive: 5 },
    { folio: '002', count: 7, daysInactive: 6 },
  ])
  expect(result.duplicates).toEqual([
    {
      folio: '001',
      occurrences: 2,
      totalCount: 5,
      rows: [
        { count: 2, daysInactive: 10 },
        { count: 3, daysInactive: 5 },
      ],
    },
  ])
})

it('agrega variantes de mayúsculas en un solo folio', async () => {
  const { workbook, sheet } = sheetWithHeaders(['Folio', 'Conteo'])
  writeRows(sheet, [
    ['use-001', 2],
    ['USE-001', 3],
  ])
  const result = await parse(workbook)
  expect(result.entries).toEqual([
    { folio: 'use-001', count: 5, daysInactive: null },
  ])
  expect(result.duplicates).toEqual([
    {
      folio: 'use-001',
      occurrences: 2,
      totalCount: 5,
      rows: [
        { count: 2, daysInactive: null },
        { count: 3, daysInactive: null },
      ],
    },
  ])
})

it('rechaza extensión inválida, base64 vacío, corrupto y hoja sin columnas', async () => {
  await expect(
    parseUsageWorkbook({ fileName: 'uso.xls', fileBase64: 'abc' }),
  ).rejects.toMatchObject({ statusCode: 422, code: 'invalid_usage_file' })
  await expect(
    parseUsageWorkbook({ fileName: 'uso.xlsx', fileBase64: '' }),
  ).rejects.toMatchObject({ statusCode: 422, code: 'invalid_usage_file' })
  const corrupt = Buffer.from('no es un excel').toString('base64')
  await expect(
    parseUsageWorkbook({ fileName: 'uso.xlsx', fileBase64: corrupt }),
  ).rejects.toBeInstanceOf(AppError)
  const workbook = new ExcelJS.Workbook()
  workbook.addWorksheet('Sin columnas').getCell(1, 1).value = 'Folio'
  await expect(parse(workbook)).rejects.toMatchObject({
    statusCode: 422,
    code: 'invalid_usage_file',
    message: 'No se encontró una hoja con las columnas "Folio" y "Conteo"',
  })
})

it('rechaza archivos mayores a 2 MiB y más de 5000 filas', async () => {
  const big = Buffer.alloc(USAGE_MAX_FILE_BYTES + 1).toString('base64')
  await expect(
    parseUsageWorkbook({ fileName: 'uso.xlsx', fileBase64: big }),
  ).rejects.toMatchObject({ statusCode: 422, code: 'usage_too_large' })
  const { workbook, sheet } = sheetWithHeaders(['Folio', 'Conteo'])
  for (let index = 0; index <= USAGE_MAX_ROWS; index += 1) {
    sheet.getCell(index + 2, 1).value = `F-${index}`
    sheet.getCell(index + 2, 2).value = 1
  }
  await expect(parse(workbook)).rejects.toMatchObject({
    statusCode: 422,
    code: 'usage_too_large',
  })
})

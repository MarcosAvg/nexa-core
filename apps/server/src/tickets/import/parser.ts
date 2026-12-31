import ExcelJS from 'exceljs'

import { AppError } from '../../http/errors.js'
import type { ImportCatalog } from './catalog.js'
import {
  buildSheetColumns,
  DATA_START_ROW,
  HEADER_ROW,
  IMPORT_MAX_FILE_BYTES,
  IMPORT_MAX_ROWS,
  IMPORT_SHEETS,
  IMPORT_SHEET_LABELS,
  normalizeHeader,
  type ImportColumn,
  type ImportSheet,
} from './contract.js'

export type ParsedImportRow = {
  sheet: ImportSheet
  rowNumber: number
  fields: Record<string, string>
}

function invalidFile(message: string): AppError {
  return new AppError(422, 'invalid_import_file', message)
}

function dateText(value: Date): string {
  if (value.getUTCFullYear() <= 1900) {
    const hh = String(value.getUTCHours()).padStart(2, '0')
    const mm = String(value.getUTCMinutes()).padStart(2, '0')
    return `${hh}:${mm}`
  }
  const day = String(value.getUTCDate()).padStart(2, '0')
  const month = String(value.getUTCMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${value.getUTCFullYear()}`
}

function objectText(value: object, cell: ExcelJS.Cell): string {
  if ('result' in value) {
    const result = (value as { result?: ExcelJS.CellValue }).result
    return result === null || result === undefined ? '' : String(result).trim()
  }
  const link = (value as { hyperlink?: string }).hyperlink
  if (typeof link === 'string' && link.includes('@')) return link.trim()
  const text =
    (value as { text?: string }).text ??
    (cell as unknown as { text?: string }).text ??
    ''
  return String(text).trim()
}

function cellText(cell: ExcelJS.Cell): string {
  const value = cell.value
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return dateText(value)
  if (typeof value === 'object') return objectText(value, cell)
  return String(value).trim()
}

function columnMap(
  sheet: ExcelJS.Worksheet,
  columns: ImportColumn[],
): Map<number, ImportColumn> {
  const byHeader = new Map<string, ImportColumn>()
  for (const column of columns) {
    byHeader.set(normalizeHeader(column.label), column)
  }
  const byColumn = new Map<number, ImportColumn>()
  sheet.getRow(HEADER_ROW).eachCell((cell, col) => {
    const column = byHeader.get(normalizeHeader(cellText(cell)))
    if (column) byColumn.set(col, column)
  })
  return byColumn
}

function parseSheetRows(
  sheet: ExcelJS.Worksheet,
  sheetKey: ImportSheet,
  columns: ImportColumn[],
): ParsedImportRow[] {
  const mapped = columnMap(sheet, columns)
  if (mapped.size === 0) return []
  const rows: ParsedImportRow[] = []
  for (
    let rowNumber = DATA_START_ROW;
    rowNumber <= sheet.rowCount;
    rowNumber += 1
  ) {
    const row = sheet.getRow(rowNumber)
    const fields: Record<string, string> = {}
    let hasData = false
    for (const [col, column] of mapped) {
      const value = cellText(row.getCell(col))
      fields[column.field] = value
      if (value) hasData = true
    }
    if (hasData) rows.push({ sheet: sheetKey, rowNumber, fields })
  }
  return rows
}

function decodeBase64(fileBase64: string): Buffer {
  const buffer = Buffer.from(fileBase64, 'base64')
  if (buffer.byteLength === 0) {
    throw invalidFile('El archivo está vacío o dañado')
  }
  if (buffer.byteLength > IMPORT_MAX_FILE_BYTES) {
    throw new AppError(
      422,
      'import_too_large',
      'El archivo excede el tamaño máximo permitido',
    )
  }
  return buffer
}

function recognizedSheets(
  workbook: ExcelJS.Workbook,
): Map<ImportSheet, ExcelJS.Worksheet> {
  const byKey = new Map<ImportSheet, ExcelJS.Worksheet>()
  for (const sheet of workbook.worksheets) {
    const normalized = normalizeHeader(sheet.name)
    const match = IMPORT_SHEETS.find(
      (item) => normalizeHeader(IMPORT_SHEET_LABELS[item.key]) === normalized,
    )
    if (match) byKey.set(match.key, sheet)
  }
  if (byKey.size === 0) {
    throw invalidFile(
      'El archivo no contiene hojas reconocidas. Descarga la plantilla actual.',
    )
  }
  return byKey
}

export async function parseImportWorkbook(input: {
  fileName: string
  fileBase64: string
  catalog: ImportCatalog
}): Promise<ParsedImportRow[]> {
  if (!input.fileName.toLowerCase().endsWith('.xlsx')) {
    throw invalidFile('Solo se admiten archivos .xlsx')
  }
  const buffer = decodeBase64(input.fileBase64)
  const workbook = new ExcelJS.Workbook()
  try {
    await workbook.xlsx.load(Uint8Array.from(buffer).buffer)
  } catch {
    throw invalidFile('El archivo no es un Excel válido o está dañado')
  }
  const sheetByKey = recognizedSheets(workbook)
  const rows: ParsedImportRow[] = []
  for (const item of IMPORT_SHEETS) {
    const sheet = sheetByKey.get(item.key)
    if (!sheet) continue
    const columns = buildSheetColumns(item.key, input.catalog)
    rows.push(...parseSheetRows(sheet, item.key, columns))
    if (rows.length > IMPORT_MAX_ROWS) {
      throw new AppError(
        422,
        'import_too_large',
        `La plantilla permite como máximo ${IMPORT_MAX_ROWS} filas`,
      )
    }
  }
  return rows
}

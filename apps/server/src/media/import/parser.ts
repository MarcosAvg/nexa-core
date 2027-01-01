import ExcelJS from 'exceljs'

import { AppError } from '../../http/errors.js'
import {
  IMPORT_MAX_FILE_BYTES,
  IMPORT_MAX_ROWS,
  normalizeHeader,
} from '../../tickets/import/contract.js'
import {
  MEDIA_IMPORT_DATA_START_ROW,
  MEDIA_IMPORT_HEADER_ROW,
  MEDIA_IMPORT_SHEET_NAME,
} from './contract.js'

export type ParsedMediaImportRow = {
  rowNumber: number
  mediaType: string
  identifier: string
}

function invalidFile(message: string): AppError {
  return new AppError(422, 'invalid_import_file', message)
}

function cellText(cell: ExcelJS.Cell): string {
  const value = cell.value
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') {
    if ('result' in value) {
      const result = (value as { result?: ExcelJS.CellValue }).result
      return result === null || result === undefined
        ? ''
        : String(result).trim()
    }
    const text =
      (value as { text?: string }).text ??
      (cell as unknown as { text?: string }).text ??
      ''
    return String(text).trim()
  }
  return String(value).trim()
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

function findSheet(workbook: ExcelJS.Workbook): ExcelJS.Worksheet {
  const normalized = normalizeHeader(MEDIA_IMPORT_SHEET_NAME)
  const sheet = workbook.worksheets.find(
    (item) => normalizeHeader(item.name) === normalized,
  )
  if (!sheet) {
    throw invalidFile(
      'El archivo no contiene la hoja Medios. Descarga la plantilla actual.',
    )
  }
  return sheet
}

function headerColumns(sheet: ExcelJS.Worksheet): {
  mediaType: number
  identifier: number
} {
  const columns = new Map<string, number>()
  sheet.getRow(MEDIA_IMPORT_HEADER_ROW).eachCell((cell, col) => {
    const label = normalizeHeader(cellText(cell))
    if (label === 'tipo' || label === 'tipo de medio') columns.set('tipo', col)
    if (label === 'folio') columns.set('folio', col)
  })
  const mediaType = columns.get('tipo')
  const identifier = columns.get('folio')
  if (!mediaType || !identifier) {
    throw invalidFile(
      'El archivo no contiene las columnas Tipo y Folio en la hoja Medios',
    )
  }
  return { mediaType, identifier }
}

function parseRows(
  sheet: ExcelJS.Worksheet,
  columns: { mediaType: number; identifier: number },
): ParsedMediaImportRow[] {
  const rows: ParsedMediaImportRow[] = []
  for (
    let rowNumber = MEDIA_IMPORT_DATA_START_ROW;
    rowNumber <= sheet.rowCount;
    rowNumber += 1
  ) {
    const row = sheet.getRow(rowNumber)
    const mediaType = cellText(row.getCell(columns.mediaType))
    const identifier = cellText(row.getCell(columns.identifier))
    if (!mediaType && !identifier) continue
    rows.push({ rowNumber, mediaType, identifier })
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

export async function parseMediaImportWorkbook(input: {
  fileName: string
  fileBase64: string
}): Promise<ParsedMediaImportRow[]> {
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
  const sheet = findSheet(workbook)
  const columns = headerColumns(sheet)
  return parseRows(sheet, columns)
}

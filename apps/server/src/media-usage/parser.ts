import ExcelJS from 'exceljs'

import { AppError } from '../http/errors.js'
import { normalizeHeader } from '../tickets/import/contract.js'
import { aggregateUsageEntries } from './usage-rules.js'
import type {
  UsageDuplicate,
  UsageEntry,
  UsageRawEntry,
} from './usage-rules.js'

export type {
  UsageDuplicate,
  UsageEntry,
  UsageRawEntry,
} from './usage-rules.js'

export const USAGE_MAX_FILE_BYTES = 2 * 1024 * 1024
export const USAGE_MAX_ROWS = 5000

const DAY_MS = 86_400_000
const EXCEL_SERIAL_EPOCH_OFFSET = 25_569

const MODIFIED_HEADERS = new Set(['ultima modificacion', 'creacion'])
const LAST_USED_HEADERS = new Set([
  'ultimo registro',
  'ultimo evento',
  'ultimo acceso',
  'fecha y hora del evento',
])

export type ParsedUsageFile = {
  rawEntries: UsageRawEntry[]
  totalRows: number
  entries: UsageEntry[]
  duplicates: UsageDuplicate[]
}

type UsageColumns = {
  headerRow: number
  folio: number
  count: number
  modifiedAt: number | null
  lastUsedAt: number | null
}

type HeaderColumns = {
  folio?: number
  count?: number
  modifiedAt?: number
  lastUsedAt?: number
}

type UsageLimits = {
  creationLimit: Date | null
  inactivityLimit: Date | null
}

type FormulaValue = { result?: unknown }

function invalidUsageFile(message: string): AppError {
  return new AppError(422, 'invalid_usage_file', message)
}

function usageTooLarge(message: string): AppError {
  return new AppError(422, 'usage_too_large', message)
}

function validDate(date: Date): Date | null {
  return Number.isNaN(date.getTime()) ? null : date
}

function parseExcelSerial(value: number): Date | null {
  if (!Number.isFinite(value) || value <= 0) return null
  const utcDays = Math.floor(value - EXCEL_SERIAL_EPOCH_OFFSET)
  const fraction = value - Math.floor(value)
  return validDate(new Date(utcDays * DAY_MS + Math.round(fraction * DAY_MS)))
}

function resolveDayMonth(
  first: number,
  second: number,
): { day: number; month: number } | null {
  if (first > 12 && second > 12) return null
  if (second > 12) return { day: second, month: first }
  return { day: first, month: second }
}

function isValidTime(hour: number, minute: number, second: number): boolean {
  return hour <= 23 && minute <= 59 && second <= 59
}

function matchesDate(
  date: Date,
  year: number,
  month: number,
  day: number,
): boolean {
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

function parseSlashDate(text: string): Date | null {
  const match =
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(
      text,
    )
  if (!match) return null
  const parts = resolveDayMonth(Number(match[1]), Number(match[2]))
  if (!parts) return null
  const year = Number(match[3])
  const hour = Number(match[4] ?? '0')
  const minute = Number(match[5] ?? '0')
  const second = Number(match[6] ?? '0')
  if (!isValidTime(hour, minute, second)) return null
  const date = new Date(
    Date.UTC(year, parts.month - 1, parts.day, hour, minute, second),
  )
  if (!matchesDate(date, year, parts.month, parts.day)) return null
  return date
}

export function parseUsageDate(value: unknown): Date | null {
  if (value instanceof Date) return validDate(value)
  if (typeof value === 'number') return parseExcelSerial(value)
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text) return null
  if (text.includes('/')) return parseSlashDate(text)
  if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return null
  return validDate(new Date(text))
}

function isFormulaValue(value: unknown): value is FormulaValue {
  return typeof value === 'object' && value !== null && 'result' in value
}

function rawCellValue(cell: ExcelJS.Cell): unknown {
  const value = cell.value
  if (isFormulaValue(value)) return value.result
  return value
}

function cellText(cell: ExcelJS.Cell): string {
  return String(cell.text ?? '').trim()
}

function headerLabel(cell: ExcelJS.Cell): string {
  return normalizeHeader(cellText(cell)).replace(/\*/g, '').trim()
}

function readHeaderRow(row: ExcelJS.Row): HeaderColumns {
  const columns: HeaderColumns = {}
  row.eachCell((cell, col) => {
    const label = headerLabel(cell)
    if (!label) return
    if (label === 'folio' && columns.folio === undefined) columns.folio = col
    else if (label === 'conteo' && columns.count === undefined)
      columns.count = col
    else if (MODIFIED_HEADERS.has(label) && columns.modifiedAt === undefined)
      columns.modifiedAt = col
    else if (LAST_USED_HEADERS.has(label) && columns.lastUsedAt === undefined)
      columns.lastUsedAt = col
  })
  return columns
}

function findUsageColumns(sheet: ExcelJS.Worksheet): UsageColumns | null {
  for (let rowNumber = 1; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const columns = readHeaderRow(sheet.getRow(rowNumber))
    if (columns.folio !== undefined && columns.count !== undefined) {
      return {
        headerRow: rowNumber,
        folio: columns.folio,
        count: columns.count,
        modifiedAt: columns.modifiedAt ?? null,
        lastUsedAt: columns.lastUsedAt ?? null,
      }
    }
  }
  return null
}

function findUsageSheet(workbook: ExcelJS.Workbook): {
  sheet: ExcelJS.Worksheet
  columns: UsageColumns
} {
  for (const sheet of workbook.worksheets) {
    const columns = findUsageColumns(sheet)
    if (columns) return { sheet, columns }
  }
  throw invalidUsageFile(
    'No se encontró una hoja con las columnas "Folio" y "Conteo"',
  )
}

function decodeBase64(fileBase64: string): Buffer {
  const normalized = fileBase64.trim()
  if (!normalized) throw invalidUsageFile('El archivo está vacío o dañado')
  const buffer = Buffer.from(normalized, 'base64')
  if (buffer.byteLength === 0) {
    throw invalidUsageFile('El archivo está vacío o dañado')
  }
  if (buffer.byteLength > USAGE_MAX_FILE_BYTES) {
    throw usageTooLarge('El archivo excede el tamaño máximo permitido (2 MiB)')
  }
  return buffer
}

function rowIsEmpty(row: ExcelJS.Row, columns: UsageColumns): boolean {
  const indexes = [columns.folio, columns.count]
  if (columns.modifiedAt !== null) indexes.push(columns.modifiedAt)
  if (columns.lastUsedAt !== null) indexes.push(columns.lastUsedAt)
  return indexes.every((column) => cellText(row.getCell(column)) === '')
}

function parseCount(cell: ExcelJS.Cell): number | null {
  const value = rawCellValue(cell)
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? Math.trunc(value) : null
  }
  const text = typeof value === 'string' ? value.trim() : cellText(cell)
  if (!/^\d+$/.test(text)) return null
  const parsed = Number.parseInt(text, 10)
  return Number.isFinite(parsed) ? parsed : null
}

function buildRawEntry(input: {
  row: ExcelJS.Row
  rowNumber: number
  columns: UsageColumns
  limits: UsageLimits
}): UsageRawEntry | null {
  const { row, rowNumber, columns, limits } = input
  const folio = cellText(row.getCell(columns.folio))
  if (!folio) return null
  const count = parseCount(row.getCell(columns.count))
  if (count === null) return null
  const modifiedAt = columns.modifiedAt
    ? parseUsageDate(rawCellValue(row.getCell(columns.modifiedAt)))
    : null
  if (
    limits.creationLimit &&
    modifiedAt &&
    modifiedAt.getTime() > limits.creationLimit.getTime()
  ) {
    return null
  }
  const lastUsedAt = columns.lastUsedAt
    ? parseUsageDate(rawCellValue(row.getCell(columns.lastUsedAt)))
    : null
  const daysInactive =
    limits.inactivityLimit && lastUsedAt
      ? Math.max(
          0,
          Math.floor(
            (limits.inactivityLimit.getTime() - lastUsedAt.getTime()) / DAY_MS,
          ),
        )
      : null
  return {
    rowNumber,
    folio,
    count,
    modifiedAt,
    lastUsedAt,
    daysInactive,
  }
}

function parseUsageRows(
  sheet: ExcelJS.Worksheet,
  columns: UsageColumns,
  limits: UsageLimits,
): UsageRawEntry[] {
  const entries: UsageRawEntry[] = []
  let dataRows = 0
  for (
    let rowNumber = columns.headerRow + 1;
    rowNumber <= sheet.rowCount;
    rowNumber += 1
  ) {
    const row = sheet.getRow(rowNumber)
    if (rowIsEmpty(row, columns)) continue
    dataRows += 1
    if (dataRows > USAGE_MAX_ROWS) {
      throw usageTooLarge(
        `La plantilla permite como máximo ${USAGE_MAX_ROWS} filas`,
      )
    }
    const entry = buildRawEntry({ row, rowNumber, columns, limits })
    if (entry) entries.push(entry)
  }
  return entries
}

function parseLimitDate(value: string | undefined): Date | null {
  return value ? parseUsageDate(value) : null
}

export async function parseUsageWorkbook(input: {
  fileName: string
  fileBase64: string
  creationLimitDate?: string
  inactivityLimitDate?: string
}): Promise<ParsedUsageFile> {
  if (!input.fileName.toLowerCase().endsWith('.xlsx')) {
    throw invalidUsageFile('Solo se admiten archivos .xlsx')
  }
  const buffer = decodeBase64(input.fileBase64)
  const workbook = new ExcelJS.Workbook()
  try {
    await workbook.xlsx.load(Uint8Array.from(buffer).buffer)
  } catch {
    throw invalidUsageFile('El archivo no es un Excel válido o está dañado')
  }
  const { sheet, columns } = findUsageSheet(workbook)
  const limits: UsageLimits = {
    creationLimit: parseLimitDate(input.creationLimitDate),
    inactivityLimit: parseLimitDate(input.inactivityLimitDate),
  }
  const rawEntries = parseUsageRows(sheet, columns, limits)
  const { entries, duplicates } = aggregateUsageEntries(rawEntries)
  return { rawEntries, totalRows: rawEntries.length, entries, duplicates }
}

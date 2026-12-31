import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { AppError } from '../../http/errors.js'
import { createTicket } from '../tickets.js'
import type { TicketCreateInput } from '../schemas.js'
import { analyzeImportRows, type AnalyzedImportRow } from './analyze.js'
import { loadImportCatalog } from './catalog.js'
import { IMPORT_SHEETS, type ImportSheet } from './contract.js'
import type {
  ImportCommitResult,
  ImportCommitRowResult,
  ImportDecisions,
} from './dto.js'
import { parseImportWorkbook } from './parser.js'

function rowRef(key: string): { sheet: ImportSheet; rowNumber: number } {
  const [sheetRaw, rowRaw] = key.split(':')
  const sheet =
    IMPORT_SHEETS.find((item) => item.key === sheetRaw)?.key ?? 'creation'
  return { sheet, rowNumber: Number(rowRaw) || 0 }
}

function failedRow(key: string, message: string): ImportCommitRowResult {
  return { key, ...rowRef(key), status: 'failed', message }
}

function firstErrorMessage(row: AnalyzedImportRow): string {
  const error = row.dto.issues.find((item) => item.severity === 'error')
  return error?.message ?? 'La fila tiene errores'
}

async function commitRow(input: {
  db: Database
  actor: Actor
  key: string
  row: AnalyzedImportRow | undefined
}): Promise<ImportCommitRowResult> {
  const { db, actor, key, row } = input
  if (!row) return failedRow(key, 'Fila no encontrada en el archivo')
  if (row.dto.status === 'error') {
    return failedRow(key, firstErrorMessage(row))
  }
  if (row.dto.status === 'needs_resolution' || !row.input) {
    return failedRow(key, 'Selecciona una persona para continuar')
  }
  try {
    const created = await createTicket(
      db,
      actor,
      row.input as TicketCreateInput,
    )
    return {
      key,
      sheet: row.dto.sheet,
      rowNumber: row.dto.rowNumber,
      status: 'created',
      ticketId: created.ticket.id,
      duplicates: created.duplicates,
    }
  } catch (error) {
    if (error instanceof AppError) return failedRow(key, error.message)
    throw error
  }
}

function uniqueSelected(selected: string[]): string[] {
  return [...new Set(selected)]
}

export async function commitTicketImport(input: {
  db: Database
  actor: Actor
  fileName: string
  fileBase64: string
  selected: string[]
  decisions?: ImportDecisions
}): Promise<ImportCommitResult> {
  const catalog = await loadImportCatalog(input.db, input.actor)
  const parsed = await parseImportWorkbook({
    fileName: input.fileName,
    fileBase64: input.fileBase64,
    catalog,
  })
  if (parsed.length === 0) {
    throw new AppError(
      422,
      'empty_import',
      'El archivo no contiene filas con datos',
    )
  }
  const analyzed = await analyzeImportRows({
    db: input.db,
    actor: input.actor,
    catalog,
    parsed,
    decisions: input.decisions ?? {},
  })
  const byKey = new Map(analyzed.map((item) => [item.dto.key, item]))
  const rows: ImportCommitRowResult[] = []
  for (const key of uniqueSelected(input.selected)) {
    rows.push(
      await commitRow({
        db: input.db,
        actor: input.actor,
        key,
        row: byKey.get(key),
      }),
    )
  }
  const created = rows.filter((row) => row.status === 'created').length
  return { created, failed: rows.length - created, rows }
}

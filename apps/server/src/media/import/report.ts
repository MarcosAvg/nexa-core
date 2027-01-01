import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { getInstanceSettings } from '../../documents/settings.js'
import {
  buildConflictReportWorkbook,
  type ConflictReportRow,
} from '../../exports/conflict-report.js'
import { previewMediaImport, type MediaImportRowDto } from './service.js'

function toConflictRow(
  row: MediaImportRowDto,
  selected: Set<string>,
): ConflictReportRow {
  return {
    sheet: 'medios',
    label: 'Medios',
    rowNumber: row.rowNumber,
    status: row.status,
    selected: selected.has(row.key),
    summary: `${row.mediaTypeName}${row.identifier ? ` · ${row.identifier}` : ''}`,
    issues: row.issues.map((item) => item.message),
    candidates: [],
    entries: [
      { label: 'Tipo', value: row.mediaTypeName },
      { label: 'Folio', value: row.identifier ?? '—' },
    ],
    changes: [],
    accessChanges: [],
    duplicateTickets: [],
  }
}

export async function buildMediaImportConflictReport(input: {
  db: Database
  actor: Actor
  fileName: string
  fileBase64: string
  selected?: string[]
}): Promise<Buffer> {
  const [settings, preview] = await Promise.all([
    getInstanceSettings(input.db),
    previewMediaImport(input),
  ])
  const selected = new Set(input.selected ?? [])
  return buildConflictReportWorkbook({
    title: 'Conflictos de importación de medios',
    fileName: input.fileName,
    organizationName: settings.organizationName,
    timezone: settings.timezone,
    rows: preview.rows.map((row) => toConflictRow(row, selected)),
  })
}

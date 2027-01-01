import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { getInstanceSettings } from '../../documents/settings.js'
import {
  buildConflictReportWorkbook,
  type ConflictReportRow,
} from '../../exports/conflict-report.js'
import { IMPORT_SHEET_LABELS } from './contract.js'
import type { ImportDecisions, ImportPersonCandidate } from './dto.js'
import type { ImportRowDto } from './dto.js'
import { previewTicketImport } from './preview.js'

function candidateLabel(candidate: ImportPersonCandidate): string {
  return [candidate.fullName, candidate.employeeNumber, candidate.email]
    .filter((value): value is string => Boolean(value))
    .join(' · ')
}

export function toConflictReportRow(
  row: ImportRowDto,
  selected: Set<string>,
): ConflictReportRow {
  return {
    sheet: row.sheet,
    label: IMPORT_SHEET_LABELS[row.sheet],
    rowNumber: row.rowNumber,
    status: row.status,
    selected: selected.has(row.key),
    summary: row.summary,
    issues: row.issues.map((issue) => issue.message),
    candidates: row.candidates.map(candidateLabel),
    entries: row.details.entries,
    changes: row.details.changes ?? [],
    accessChanges: row.details.accessChanges ?? [],
    duplicateTickets: row.duplicateTickets.map(
      (ticket) => `${ticket.id} · ${ticket.status}`,
    ),
  }
}

export async function buildTicketImportConflictReport(input: {
  db: Database
  actor: Actor
  fileName: string
  fileBase64: string
  decisions?: ImportDecisions
  selected?: string[]
}): Promise<Buffer> {
  const [settings, preview] = await Promise.all([
    getInstanceSettings(input.db),
    previewTicketImport({
      db: input.db,
      actor: input.actor,
      fileName: input.fileName,
      fileBase64: input.fileBase64,
      decisions: input.decisions,
    }),
  ])
  const selected = new Set(input.selected ?? [])
  return buildConflictReportWorkbook({
    title: 'Conflictos de importación de tiquets',
    fileName: input.fileName,
    organizationName: settings.organizationName,
    timezone: settings.timezone,
    rows: preview.rows.map((row) => toConflictReportRow(row, selected)),
  })
}

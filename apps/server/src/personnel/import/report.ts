import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { getInstanceSettings } from '../../documents/settings.js'
import {
  buildConflictReportWorkbook,
  type ConflictReportRow,
} from '../../exports/conflict-report.js'
import { IMPORT_SHEET_LABELS } from '../../tickets/import/contract.js'
import type { ImportPersonCandidate } from '../../tickets/import/dto.js'
import type { PersonnelImportRowDto } from './analysis.js'
import { loadPersonnelImportAnalysis } from './preview.js'

function candidateLabel(candidate: ImportPersonCandidate): string {
  return [candidate.fullName, candidate.employeeNumber, candidate.email]
    .filter((value): value is string => Boolean(value))
    .join(' · ')
}

function toConflictReportRow(
  row: PersonnelImportRowDto,
  selected: Set<string>,
): ConflictReportRow {
  return {
    sheet: 'creation',
    label: IMPORT_SHEET_LABELS.creation,
    rowNumber: row.rowNumber,
    status: row.status,
    selected: selected.has(row.key),
    summary: row.summary,
    issues: row.issues.map((item) => item.message),
    candidates: row.candidates.map(candidateLabel),
    entries: row.details.entries,
    changes: [],
    accessChanges: [],
    duplicateTickets: [],
  }
}

function hiddenForScope(row: PersonnelImportRowDto): boolean {
  return row.issues.some((item) => item.code === 'out_of_scope')
}

export async function buildPersonnelImportConflictReport(input: {
  db: Database
  actor: Actor
  fileName: string
  fileBase64: string
  selected?: string[]
}): Promise<Buffer> {
  const [settings, analysis] = await Promise.all([
    getInstanceSettings(input.db),
    loadPersonnelImportAnalysis(input),
  ])
  const selected = new Set(input.selected ?? [])
  const visible = analysis.rows.filter((row) => !hiddenForScope(row))
  return buildConflictReportWorkbook({
    title: 'Conflictos de importación de personal',
    fileName: input.fileName,
    organizationName: settings.organizationName,
    timezone: settings.timezone,
    rows: visible.map((row) => toConflictReportRow(row, selected)),
  })
}

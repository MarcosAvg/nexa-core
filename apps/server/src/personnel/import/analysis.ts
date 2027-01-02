import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { analyzeCreationRow } from '../../tickets/import/analyze-creation.js'
import {
  issue,
  type AnalyzeContext,
  type AnalyzedImportRow,
} from '../../tickets/import/analyze-shared.js'
import type { ImportCatalog } from '../../tickets/import/catalog.js'
import type {
  ImportIssue,
  ImportPersonCandidate,
} from '../../tickets/import/dto.js'
import type { ParsedImportRow } from '../../tickets/import/parser.js'
import { normalizeLookup } from '../../tickets/import/resolve.js'
import { similarPersonNames } from '../name-match.js'
import { personnelCreateSchema, type PersonnelCreateInput } from '../schemas.js'

type PersonnelImportIssue = ImportIssue
type PersonnelImportCandidate = ImportPersonCandidate

export type PersonnelImportRowDto = {
  key: string
  rowNumber: number
  status: 'ready' | 'error'
  summary: string
  issues: PersonnelImportIssue[]
  candidates: PersonnelImportCandidate[]
  details: { entries: Array<{ label: string; value: string }> }
}

export type PersonnelImportPreviewDto = { rows: PersonnelImportRowDto[] }

export type PersonnelImportRowInput = {
  key: string
  input: PersonnelCreateInput
}

function mapIssues(source: PersonnelImportIssue[]): PersonnelImportIssue[] {
  const mapped: PersonnelImportIssue[] = []
  for (const item of source) {
    if (item.code === 'duplicate_active_ticket') continue
    if (item.code === 'duplicate_person') {
      mapped.push(
        issue(
          'person_already_exists',
          'error',
          'Ya existe una persona con datos similares',
        ),
      )
      continue
    }
    if (
      item.code === 'not_found' &&
      item.message.includes('fuera de alcance')
    ) {
      mapped.push(
        issue(
          'out_of_scope',
          'error',
          'El edificio o la unidad están fuera de alcance',
        ),
      )
      continue
    }
    mapped.push(item)
  }
  return mapped
}

function hasError(issues: PersonnelImportIssue[]): boolean {
  return issues.some((item) => item.severity === 'error')
}

function hasSimilarName(
  source: ParsedImportRow,
  rows: ParsedImportRow[],
): boolean {
  const firstName = source.fields.firstName ?? ''
  const lastName = source.fields.lastName ?? ''
  if (!normalizeLookup(firstName) || !normalizeLookup(lastName)) return false
  return rows.some(
    (other) =>
      other !== source &&
      similarPersonNames(
        { firstName, lastName },
        {
          firstName: other.fields.firstName ?? '',
          lastName: other.fields.lastName ?? '',
        },
      ),
  )
}

function addDuplicateIssue(
  issues: PersonnelImportIssue[],
  source: ParsedImportRow,
  rows: ParsedImportRow[],
): void {
  if (hasSimilarName(source, rows)) {
    issues.push(
      issue(
        'duplicate_in_file',
        'error',
        'La persona está duplicada en el archivo',
      ),
    )
  }
}

function parseRowInput(
  analyzed: AnalyzedImportRow,
  issues: PersonnelImportIssue[],
): PersonnelCreateInput | null {
  if (!analyzed.input || hasError(issues)) return null
  const parsed = personnelCreateSchema.safeParse(analyzed.input.requestData)
  if (parsed.success) return parsed.data
  issues.push(
    issue(
      'validation_error',
      'error',
      parsed.error.issues.map((item) => item.message).join(', '),
    ),
  )
  return null
}

function buildPreviewRow(input: {
  analyzed: AnalyzedImportRow
  source: ParsedImportRow
  sourceRows: ParsedImportRow[]
}): { row: PersonnelImportRowDto; input: PersonnelCreateInput | null } {
  const issues = mapIssues(input.analyzed.dto.issues)
  addDuplicateIssue(issues, input.source, input.sourceRows)
  const parsedInput = parseRowInput(input.analyzed, issues)
  if (!hasError(issues) && !parsedInput) {
    issues.push(issue('invalid_row', 'error', 'La fila no se pudo preparar'))
  }
  const status = hasError(issues) ? 'error' : 'ready'
  const row: PersonnelImportRowDto = {
    key: input.analyzed.dto.key,
    rowNumber: input.analyzed.dto.rowNumber,
    status,
    summary: input.analyzed.dto.summary,
    issues,
    candidates: input.analyzed.dto.candidates,
    details: { entries: input.analyzed.dto.details.entries },
  }
  return { row, input: status === 'ready' ? parsedInput : null }
}

export async function analyzePersonnelRows(
  db: Database,
  actor: Actor,
  catalog: ImportCatalog,
  parsedCreationRows: ParsedImportRow[],
): Promise<{
  previewRows: PersonnelImportRowDto[]
  inputs: Map<string, PersonnelImportRowInput>
}> {
  const ctx: AnalyzeContext = {
    db,
    actor,
    catalog,
    decisions: {},
  }
  const analyzed: AnalyzedImportRow[] = []
  for (const row of parsedCreationRows) {
    analyzed.push(await analyzeCreationRow(ctx, row))
  }
  const previewRows: PersonnelImportRowDto[] = []
  const inputs = new Map<string, PersonnelImportRowInput>()
  analyzed.forEach((item, index) => {
    const source = parsedCreationRows[index]
    if (!source) return
    const { row, input } = buildPreviewRow({
      analyzed: item,
      source,
      sourceRows: parsedCreationRows,
    })
    previewRows.push(row)
    if (input) inputs.set(row.key, { key: row.key, input })
  })
  return { previewRows, inputs }
}

import type { PersonnelDto } from '../../personnel/service.js'
import { resolvePersonRowForSheet } from './analyze-person-row.js'
import {
  addActiveDuplicates,
  addValidationIssues,
  finalizeRow,
  hasErrors,
  issue,
  type AnalyzeContext,
  type AnalyzedImportRow,
} from './analyze-shared.js'
import type { ImportIssue } from './dto.js'
import type { ParsedImportRow } from './parser.js'

function mediaSummary(person: PersonnelDto): string {
  if (person.media.length === 0) return 'Sin medios activos'
  return person.media
    .map((item) => `${item.mediaTypeName} (${item.status})`)
    .join(', ')
}

function terminationEntries(person: PersonnelDto): Array<{
  label: string
  value: string
}> {
  return [
    { label: 'Estado actual', value: person.administrativeStatus },
    { label: 'Medios activos', value: mediaSummary(person) },
  ]
}

function addTerminationWarning(
  person: PersonnelDto,
  issues: ImportIssue[],
): void {
  if (person.administrativeStatus === 'terminated') {
    issues.push(
      issue('already_applied', 'warning', 'La persona ya está dada de baja'),
    )
  }
}

function terminationFailure(
  row: ParsedImportRow,
  summary: string,
  issues: ImportIssue[],
): AnalyzedImportRow {
  return finalizeRow({
    sheet: 'termination',
    rowNumber: row.rowNumber,
    summary,
    issues,
    input: null,
  })
}

export async function analyzeTerminationRow(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
): Promise<AnalyzedImportRow> {
  const issues: ImportIssue[] = []
  const result = await resolvePersonRowForSheet({
    ctx,
    row,
    sheet: 'termination',
    issues,
  })
  if (result.kind !== 'person') return result.row
  const person = result.person
  const summary = `${person.lastName}, ${person.firstName}`
  addTerminationWarning(person, issues)
  const input = {
    type: 'termination' as const,
    targetPersonId: person.id,
    requestData: {},
    description: (row.fields.description ?? '').trim() || null,
  }
  await addValidationIssues(ctx, input, issues)
  if (hasErrors(issues)) return terminationFailure(row, summary, issues)
  const duplicates = await addActiveDuplicates(ctx, input, issues)
  return finalizeRow({
    sheet: 'termination',
    rowNumber: row.rowNumber,
    summary,
    issues,
    details: { entries: terminationEntries(person) },
    duplicates,
    input,
  })
}

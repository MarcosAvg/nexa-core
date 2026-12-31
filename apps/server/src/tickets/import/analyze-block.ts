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

function blockWarnings(person: PersonnelDto, issues: ImportIssue[]): void {
  if (person.administrativeStatus === 'blocked') {
    issues.push(
      issue('already_applied', 'warning', 'La persona ya está bloqueada'),
    )
  }
  if (person.administrativeStatus === 'terminated') {
    issues.push(
      issue('already_applied', 'warning', 'La persona ya está dada de baja'),
    )
  }
}

export async function analyzeBlockRow(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
): Promise<AnalyzedImportRow> {
  const issues: ImportIssue[] = []
  const result = await resolvePersonRowForSheet({
    ctx,
    row,
    sheet: 'block',
    issues,
  })
  if (result.kind !== 'person') return result.row
  const person = result.person
  const summary = `${person.lastName}, ${person.firstName}`
  blockWarnings(person, issues)
  const input = {
    type: 'block' as const,
    targetPersonId: person.id,
    requestData: {},
    description: (row.fields.description ?? '').trim() || null,
  }
  await addValidationIssues(ctx, input, issues)
  if (hasErrors(issues)) {
    return finalizeRow({
      sheet: 'block',
      rowNumber: row.rowNumber,
      summary,
      issues,
      input: null,
    })
  }
  const duplicates = await addActiveDuplicates(ctx, input, issues)
  return finalizeRow({
    sheet: 'block',
    rowNumber: row.rowNumber,
    summary,
    issues,
    details: {
      entries: [
        { label: 'Estado actual', value: person.administrativeStatus },
        { label: 'Medios activos', value: mediaSummary(person) },
      ],
    },
    duplicates,
    input,
  })
}

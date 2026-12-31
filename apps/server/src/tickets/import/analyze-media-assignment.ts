import { resolvePersonRowForSheet } from './analyze-person-row.js'
import {
  addActiveDuplicates,
  addValidationIssues,
  finalizeRow,
  hasErrors,
  type AnalyzeContext,
  type AnalyzedImportRow,
} from './analyze-shared.js'
import type { ImportIssue } from './dto.js'
import { resolveMediaType } from './media-lookup.js'
import type { ParsedImportRow } from './parser.js'

function assignmentFailure(
  row: ParsedImportRow,
  summary: string,
  issues: ImportIssue[],
  entries: Array<{ label: string; value: string }> = [],
): AnalyzedImportRow {
  return finalizeRow({
    sheet: 'assignment',
    rowNumber: row.rowNumber,
    summary,
    issues,
    details: { entries },
    input: null,
  })
}

export async function analyzeAssignment(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
): Promise<AnalyzedImportRow> {
  const issues: ImportIssue[] = []
  const resolved = await resolvePersonRowForSheet({
    ctx,
    row,
    sheet: 'assignment',
    issues,
  })
  if (resolved.kind !== 'person') return resolved.row
  const person = resolved.person
  const summary = `${person.lastName}, ${person.firstName}`
  const mediaType = resolveMediaType(ctx, row.fields.mediaTypeId, issues)
  if (hasErrors(issues) || !mediaType) {
    return assignmentFailure(row, summary, issues)
  }
  const entries = [
    { label: 'Persona', value: `${person.firstName} ${person.lastName}` },
    { label: 'Tipo de medio', value: mediaType.name },
  ]
  const input = {
    type: 'assignment' as const,
    targetPersonId: person.id,
    requestData: { mediaTypeId: mediaType.id },
    description: (row.fields.description ?? '').trim() || null,
  }
  await addValidationIssues(ctx, input, issues)
  if (hasErrors(issues)) return assignmentFailure(row, summary, issues, entries)
  const duplicates = await addActiveDuplicates(ctx, input, issues)
  return finalizeRow({
    sheet: 'assignment',
    rowNumber: row.rowNumber,
    summary,
    issues,
    details: { entries },
    duplicates,
    input,
  })
}

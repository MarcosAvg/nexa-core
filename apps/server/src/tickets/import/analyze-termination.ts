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
import { normalizeLookup } from './resolve.js'
import type { ParsedImportRow } from './parser.js'

function mediaActionFrom(raw: string): {
  action: 'return' | 'retire' | null
  error: string | null
} {
  const value = normalizeLookup(raw)
  if (value === 'devolver' || value === 'return') {
    return { action: 'return', error: null }
  }
  if (value === 'retirar' || value === 'retire') {
    return { action: 'retire', error: null }
  }
  return {
    action: null,
    error: `Destino de medios desconocido "${raw.trim()}". Usa Devolver o Retirar`,
  }
}

function parseMediaAction(
  raw: string,
  issues: ImportIssue[],
): 'return' | 'retire' | null {
  const value = raw.trim()
  if (!value) return null
  const parsed = mediaActionFrom(value)
  if (parsed.error) {
    issues.push(issue('invalid_media_action', 'error', parsed.error))
  }
  return parsed.action
}

function mediaSummary(person: PersonnelDto): string {
  if (person.media.length === 0) return 'Sin medios activos'
  return person.media
    .map((item) => `${item.mediaTypeName} (${item.status})`)
    .join(', ')
}

function terminationEntries(
  person: PersonnelDto,
  action: 'return' | 'retire',
): Array<{ label: string; value: string }> {
  return [
    { label: 'Estado actual', value: person.administrativeStatus },
    { label: 'Medios activos', value: mediaSummary(person) },
    {
      label: 'Destino de medios',
      value: action === 'return' ? 'Devolver' : 'Retirar',
    },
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
  const action = parseMediaAction(row.fields.mediaAction ?? '', issues)
  const result = await resolvePersonRowForSheet({
    ctx,
    row,
    sheet: 'termination',
    issues,
  })
  if (result.kind !== 'person') return result.row
  const person = result.person
  const summary = `${person.lastName}, ${person.firstName}`
  if (!action) {
    issues.push(issue('missing_required', 'error', 'Falta Destino de medios'))
  }
  if (hasErrors(issues) || !action) {
    return terminationFailure(row, summary, issues)
  }
  addTerminationWarning(person, issues)
  const input = {
    type: 'termination' as const,
    targetPersonId: person.id,
    requestData: { mediaAction: action },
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
    details: { entries: terminationEntries(person, action) },
    duplicates,
    input,
  })
}

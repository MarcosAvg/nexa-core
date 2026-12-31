import type { PersonnelDto } from '../../personnel/service.js'
import type { TicketCreateInput } from '../schemas.js'
import { buildModificationAccess } from './access.js'
import type { ModificationAccessResult } from './access-types.js'
import {
  buildUpdate,
  type UpdateResult,
} from './analyze-modification-fields.js'
import { resolvePersonForRow } from './analyze-person-lookup.js'
import {
  addActiveDuplicates,
  addValidationIssues,
  columnsFor,
  finalizeRow,
  hasErrors,
  issue,
  missingRequiredIssues,
  personName,
  type AnalyzeContext,
  type AnalyzedImportRow,
} from './analyze-shared.js'
import type { ImportIssue, ImportPersonCandidate, ImportRowDto } from './dto.js'
import type { ParsedImportRow } from './parser.js'

type ModificationEvaluation = {
  issues: ImportIssue[]
  update: UpdateResult | null
  access: ModificationAccessResult | null
}

function evaluateModification(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
  person: PersonnelDto,
): ModificationEvaluation {
  const issues: ImportIssue[] = []
  const update = buildUpdate(ctx, person, row, issues)
  if (!update) return { issues, update: null, access: null }
  const access = buildModificationAccess({
    person,
    catalog: ctx.catalog,
    building: update.building,
    fields: row.fields,
  })
  for (const error of access.errors) {
    issues.push(issue('invalid_access', 'error', error))
  }
  const hasChanges =
    update.changes.length > 0 || access.accessChanges.length > 0
  if (!hasErrors(issues) && !hasChanges) {
    issues.push(
      issue(
        'no_changes',
        'error',
        'La fila no contiene cambios para la persona',
      ),
    )
  }
  return { issues, update, access }
}

function detailsFor(
  evaluation: ModificationEvaluation,
): ImportRowDto['details'] {
  return {
    entries: evaluation.access?.entries ?? [],
    changes: evaluation.update?.changes ?? [],
    accessChanges: evaluation.access?.accessChanges ?? [],
  }
}

function failureRow(input: {
  row: ParsedImportRow
  summary: string
  issues: ImportIssue[]
  evaluation: ModificationEvaluation
}): AnalyzedImportRow {
  const { row, summary, issues, evaluation } = input
  return finalizeRow({
    sheet: 'modification',
    rowNumber: row.rowNumber,
    summary,
    issues,
    details: detailsFor(evaluation),
    input: null,
  })
}

function modificationInput(input: {
  person: PersonnelDto
  row: ParsedImportRow
  update: UpdateResult
  access: ModificationAccessResult
}): TicketCreateInput {
  const { person, row, update, access } = input
  const requestData: Record<string, unknown> = { ...update.updateFields }
  if (access.access) requestData.access = access.access
  return {
    type: 'modification',
    targetPersonId: person.id,
    requestData,
    description: (row.fields.description ?? '').trim() || null,
  }
}

async function finishModification(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
  person: PersonnelDto,
  candidates: ImportPersonCandidate[],
): Promise<AnalyzedImportRow> {
  const summary = `${person.lastName}, ${person.firstName}`
  const issues: ImportIssue[] = []
  const evaluation = evaluateModification(ctx, row, person)
  issues.push(...evaluation.issues)
  if (hasErrors(issues) || !evaluation.update || !evaluation.access) {
    return failureRow({ row, summary, issues, evaluation })
  }
  const input = modificationInput({
    person,
    row,
    update: evaluation.update,
    access: evaluation.access,
  })
  await addValidationIssues(ctx, input, issues)
  if (hasErrors(issues)) {
    return finalizeRow({
      sheet: 'modification',
      rowNumber: row.rowNumber,
      summary,
      issues,
      details: detailsFor(evaluation),
      input: null,
    })
  }
  const duplicates = await addActiveDuplicates(ctx, input, issues)
  return finalizeRow({
    sheet: 'modification',
    rowNumber: row.rowNumber,
    summary,
    issues,
    candidates,
    details: detailsFor(evaluation),
    duplicates,
    input,
  })
}

export async function analyzeModificationRow(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
): Promise<AnalyzedImportRow> {
  const summary = personName(row.fields)
  const required = missingRequiredIssues(
    row.fields,
    columnsFor(ctx, 'modification'),
  )
  if (hasErrors(required)) {
    return finalizeRow({
      sheet: 'modification',
      rowNumber: row.rowNumber,
      summary,
      issues: required,
      input: null,
    })
  }
  const resolved = await resolvePersonForRow(ctx, row)
  if (resolved.status === 'error') {
    return finalizeRow({
      sheet: 'modification',
      rowNumber: row.rowNumber,
      summary,
      issues: resolved.issues,
      input: null,
    })
  }
  if (resolved.status === 'needs_resolution') {
    return finalizeRow({
      sheet: 'modification',
      rowNumber: row.rowNumber,
      summary,
      issues: [],
      candidates: resolved.candidates,
      needsResolution: true,
      input: null,
    })
  }
  return finishModification(ctx, row, resolved.person, resolved.candidates)
}

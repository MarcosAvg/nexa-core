import type { PersonnelDto } from '../../personnel/service.js'
import { resolvePersonForRow } from './analyze-person-lookup.js'
import {
  columnsFor,
  finalizeRow,
  hasErrors,
  missingRequiredIssues,
  personName,
  type AnalyzeContext,
  type AnalyzedImportRow,
} from './analyze-shared.js'
import type { ImportIssue } from './dto.js'
import type { ParsedImportRow } from './parser.js'

export type PersonRowResult =
  | { kind: 'error'; row: AnalyzedImportRow }
  | { kind: 'needs_resolution'; row: AnalyzedImportRow }
  | { kind: 'person'; person: PersonnelDto }

export async function resolvePersonRowForSheet(input: {
  ctx: AnalyzeContext
  row: ParsedImportRow
  sheet: 'termination' | 'block' | 'assignment' | 'replacement'
  issues: ImportIssue[]
}): Promise<PersonRowResult> {
  const { ctx, row, sheet, issues } = input
  const summary = personName(row.fields)
  const required = missingRequiredIssues(row.fields, columnsFor(ctx, sheet))
  if (hasErrors(required) || hasErrors(issues)) {
    return {
      kind: 'error',
      row: finalizeRow({
        sheet,
        rowNumber: row.rowNumber,
        summary,
        issues: [...required, ...issues],
        input: null,
      }),
    }
  }
  const resolved = await resolvePersonForRow(ctx, row)
  if (resolved.status === 'error') {
    return {
      kind: 'error',
      row: finalizeRow({
        sheet,
        rowNumber: row.rowNumber,
        summary,
        issues: resolved.issues,
        input: null,
      }),
    }
  }
  if (resolved.status === 'needs_resolution') {
    return {
      kind: 'needs_resolution',
      row: finalizeRow({
        sheet,
        rowNumber: row.rowNumber,
        summary,
        issues: [],
        candidates: resolved.candidates,
        needsResolution: true,
        input: null,
      }),
    }
  }
  return { kind: 'person', person: resolved.person }
}

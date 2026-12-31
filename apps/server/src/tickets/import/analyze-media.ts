import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import type { AnalyzeContext, AnalyzedImportRow } from './analyze-shared.js'
import { analyzeAssignment } from './analyze-media-assignment.js'
import { analyzeFailureReport } from './analyze-failure-report.js'
import { analyzeReplacement } from './analyze-replacement.js'
import type { ImportCatalog } from './catalog.js'
import type { ImportDecisions } from './dto.js'
import type { ParsedImportRow } from './parser.js'

export async function analyzeMediaRow(input: {
  db: Database
  actor: Actor
  catalog: ImportCatalog
  row: ParsedImportRow
  decisions: ImportDecisions
}): Promise<AnalyzedImportRow> {
  const ctx: AnalyzeContext = {
    db: input.db,
    actor: input.actor,
    catalog: input.catalog,
    decisions: input.decisions,
  }
  if (input.row.sheet === 'assignment') {
    return analyzeAssignment(ctx, input.row)
  }
  if (input.row.sheet === 'failure_report') {
    return analyzeFailureReport(ctx, input.row)
  }
  return analyzeReplacement(ctx, input.row)
}

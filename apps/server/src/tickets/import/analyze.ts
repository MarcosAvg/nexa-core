import type { TicketCreateInput } from '../schemas.js'
import { analyzeCreationRow } from './analyze-creation.js'
import { analyzeModificationRow } from './analyze-modification.js'
import { analyzeBlockRow } from './analyze-block.js'
import { analyzeTerminationRow } from './analyze-termination.js'
import {
  finalizeRow,
  issue,
  personName,
  type AnalyzeContext,
  type AnalyzedImportRow,
} from './analyze-shared.js'
import type { ImportDecisions, ImportRowDto } from './dto.js'
import type { ParsedImportRow } from './parser.js'

export type { AnalyzedImportRow } from './analyze-shared.js'
export type { ImportDecisions } from './dto.js'

export type { ImportRowDto, ImportIssue } from './dto.js'

function unsupportedRow(
  row: ParsedImportRow,
  key: string,
): { dto: ImportRowDto; input: TicketCreateInput | null } {
  return finalizeRow({
    sheet: row.sheet,
    rowNumber: row.rowNumber,
    summary: personName(row.fields),
    issues: [
      issue(
        'unsupported_sheet',
        'error',
        `La hoja ${key} aún no está soportada en esta vista previa`,
      ),
    ],
    input: null,
  })
}

export async function analyzeImportRows(input: {
  db: AnalyzeContext['db']
  actor: AnalyzeContext['actor']
  catalog: AnalyzeContext['catalog']
  parsed: ParsedImportRow[]
  decisions: ImportDecisions
}): Promise<AnalyzedImportRow[]> {
  const ctx: AnalyzeContext = {
    db: input.db,
    actor: input.actor,
    catalog: input.catalog,
    decisions: input.decisions,
  }
  const results: AnalyzedImportRow[] = []
  for (const row of input.parsed) {
    if (row.sheet === 'creation') {
      results.push(await analyzeCreationRow(ctx, row))
    } else if (row.sheet === 'modification') {
      results.push(await analyzeModificationRow(ctx, row))
    } else if (row.sheet === 'termination') {
      results.push(await analyzeTerminationRow(ctx, row))
    } else if (row.sheet === 'block') {
      results.push(await analyzeBlockRow(ctx, row))
    } else {
      results.push(unsupportedRow(row, row.sheet))
    }
  }
  return results
}

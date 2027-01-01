import { analyzeCreationRow } from './analyze-creation.js'
import { analyzeModificationRow } from './analyze-modification.js'
import { analyzeBlockRow } from './analyze-block.js'
import { analyzeMediaRow } from './analyze-media.js'
import { analyzeTerminationRow } from './analyze-termination.js'
import type { AnalyzeContext, AnalyzedImportRow } from './analyze-shared.js'
import { markFileDuplicates } from './duplicates.js'
import type { ImportDecisions } from './dto.js'
import type { ParsedImportRow } from './parser.js'

export type { AnalyzedImportRow } from './analyze-shared.js'
export type { ImportDecisions } from './dto.js'

export async function analyzeImportRows(input: {
  db: AnalyzeContext['db']
  actor: AnalyzeContext['actor']
  catalog: AnalyzeContext['catalog']
  parsed: ParsedImportRow[]
  decisions: ImportDecisions
  requesterId?: string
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
      results.push(
        await analyzeMediaRow({
          db: input.db,
          actor: input.actor,
          catalog: input.catalog,
          row,
          decisions: input.decisions,
        }),
      )
    }
  }
  const rows = input.requesterId
    ? results.map((row) =>
        row.input
          ? { ...row, input: { ...row.input, requesterId: input.requesterId } }
          : row,
      )
    : results
  markFileDuplicates(rows)
  return rows
}

import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { AppError } from '../../http/errors.js'
import { analyzeImportRows, type ImportDecisions } from './analyze.js'
import { loadImportCatalog } from './catalog.js'
import type { ImportPreviewDto } from './dto.js'
import { parseImportWorkbook } from './parser.js'
import { listRequesterAccounts } from './requesters.js'
import { withRequesterScope } from './scope.js'

export async function previewTicketImport(input: {
  db: Database
  actor: Actor
  fileName: string
  fileBase64: string
  decisions?: ImportDecisions
}): Promise<ImportPreviewDto> {
  const [catalog, requesters] = await Promise.all([
    loadImportCatalog(input.db, input.actor),
    listRequesterAccounts(input.db),
  ])
  const parsed = await parseImportWorkbook({
    fileName: input.fileName,
    fileBase64: input.fileBase64,
    catalog,
  })
  if (parsed.length === 0) {
    throw new AppError(
      422,
      'empty_import',
      'El archivo no contiene filas con datos',
    )
  }
  const analyzed = await analyzeImportRows({
    db: input.db,
    actor: input.actor,
    catalog,
    parsed,
    decisions: input.decisions ?? {},
  })
  return {
    rows: analyzed.map((item) => item.dto),
    requesters: await withRequesterScope(input.db, requesters, analyzed),
  }
}

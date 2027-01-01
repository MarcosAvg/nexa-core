import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { AppError } from '../../http/errors.js'
import { loadImportCatalog } from '../../tickets/import/catalog.js'
import { parseImportWorkbook } from '../../tickets/import/parser.js'
import {
  analyzePersonnelRows,
  type PersonnelImportPreviewDto,
  type PersonnelImportRowDto,
  type PersonnelImportRowInput,
} from './analysis.js'

export type PersonnelImportAnalysis = {
  rows: PersonnelImportRowDto[]
  inputs: Map<string, PersonnelImportRowInput>
}

export async function loadPersonnelImportAnalysis(input: {
  db: Database
  actor: Actor
  fileName: string
  fileBase64: string
}): Promise<PersonnelImportAnalysis> {
  // Analysis uses the full catalog so out-of-scope values are reported as such;
  // the actor's real scope is enforced by the shared ticket validation.
  const catalog = await loadImportCatalog(input.db, {
    ...input.actor,
    hasGlobalScope: true,
  })
  const parsed = await parseImportWorkbook({
    fileName: input.fileName,
    fileBase64: input.fileBase64,
    catalog,
  })
  const creationRows = parsed.filter((row) => row.sheet === 'creation')
  if (creationRows.length === 0) {
    throw new AppError(
      422,
      'empty_import',
      'El archivo no contiene filas en la hoja Altas',
    )
  }
  const analysis = await analyzePersonnelRows(
    input.db,
    input.actor,
    catalog,
    creationRows,
  )
  return { rows: analysis.previewRows, inputs: analysis.inputs }
}

export async function previewPersonnelImport(input: {
  db: Database
  actor: Actor
  fileName: string
  fileBase64: string
}): Promise<PersonnelImportPreviewDto> {
  const analysis = await loadPersonnelImportAnalysis(input)
  return { rows: analysis.rows }
}

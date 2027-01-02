import ExcelJS from 'exceljs'

import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { loadImportCatalog } from './catalog.js'
import { IMPORT_SHEETS } from './contract.js'
import {
  addCatalogSheet,
  buildCatalogLists,
  catalogRanges,
} from './template-catalogs.js'
import { addInstructionsSheet } from './template-instructions.js'
import { addDataSheet } from './template-sheets.js'

export async function buildTicketImportTemplate(
  db: Database,
  actor: Actor,
  mediaTypeIds?: string[],
): Promise<Buffer> {
  const catalog = await loadImportCatalog(db, actor, mediaTypeIds)
  const lists = buildCatalogLists(catalog)
  const ranges = catalogRanges(lists)
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Nexa'
  workbook.title = 'Plantilla de solicitudes'
  addInstructionsSheet(workbook)
  addCatalogSheet(workbook, lists)
  for (const item of IMPORT_SHEETS) {
    addDataSheet(workbook, item.key, catalog, ranges)
  }
  const data = await workbook.xlsx.writeBuffer()
  return Buffer.from(data)
}

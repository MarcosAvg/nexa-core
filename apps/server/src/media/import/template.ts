import ExcelJS from 'exceljs'

import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import {
  IMPORT_MAX_ROWS,
  type ImportColumn,
} from '../../tickets/import/contract.js'
import {
  addColumnHeaders,
  addGroupHeaders,
  addListValidation,
  addSheetBanner,
  addSheetTitle,
  paintDataRows,
  setColumnWidths,
  type SheetTheme,
} from '../../tickets/import/template-style.js'
import { listMediaTypes } from '../types.js'
import {
  MEDIA_IMPORT_DATA_START_ROW,
  MEDIA_IMPORT_SHEET_NAME,
} from './contract.js'

const THEME: SheetTheme = { strong: 'FF92400E', fill: 'FFFEF3C7' }
const LAST_ROW = MEDIA_IMPORT_DATA_START_ROW + IMPORT_MAX_ROWS - 1

const COLUMNS: ImportColumn[] = [
  {
    field: 'mediaType',
    label: 'Tipo',
    group: 'Medio',
    required: true,
    width: 30,
  },
  {
    field: 'identifier',
    label: 'Folio',
    group: 'Medio',
    width: 24,
  },
]

export async function buildMediaImportTemplate(
  db: Database,
  actor: Actor,
): Promise<Buffer> {
  const types = (await listMediaTypes(db, actor)).filter(
    (type) => type.isActive,
  )
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Nexa'
  workbook.title = 'Inventario de medios'
  const sheet = workbook.addWorksheet(MEDIA_IMPORT_SHEET_NAME)
  setColumnWidths(sheet, COLUMNS)
  addSheetTitle(sheet, 'Importación de medios', COLUMNS.length, THEME)
  addSheetBanner(
    sheet,
    'Una fila por medio. El tipo debe existir en Catálogos; el folio es obligatorio si el tipo lo requiere. No incluyas estado ni asignación.',
    COLUMNS.length,
    THEME,
  )
  addGroupHeaders(sheet, COLUMNS)
  addColumnHeaders(sheet, COLUMNS)
  paintDataRows(sheet, COLUMNS, LAST_ROW)
  sheet.views = [{ state: 'frozen', xSplit: 1, ySplit: 4 }]
  sheet.autoFilter = 'A4:B4'

  const catalogs = workbook.addWorksheet('Catálogos')
  catalogs.state = 'hidden'
  catalogs.getCell('A1').value = 'Tipo de medio'
  types.forEach((type, index) => {
    catalogs.getCell(`A${index + 2}`).value = type.name
  })
  if (types.length > 0) {
    addListValidation(
      sheet,
      1,
      LAST_ROW,
      `'Catálogos'!$A$2:$A$${types.length + 1}`,
    )
  }
  const data = await workbook.xlsx.writeBuffer()
  return Buffer.from(data)
}

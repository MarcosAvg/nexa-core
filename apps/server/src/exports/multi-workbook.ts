import ExcelJS from 'exceljs'

import type { ExportSheet } from './layout.js'
import { addExportSheet } from './workbook.js'

export async function buildExportWorkbookMany(
  title: string,
  sheets: Array<ExportSheet<unknown>>,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Nexa'
  workbook.title = title
  for (const sheet of sheets) addExportSheet(workbook, sheet)
  return Buffer.from(await workbook.xlsx.writeBuffer())
}

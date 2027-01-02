import ExcelJS from 'exceljs'

import type { Database } from '../db/client.js'
import { uniqueSheetName } from '../exports/units.js'
import { getMediaUsageOptions } from './options.js'

const HEADER_ROW = 3
const FONT_NAME = 'Aptos'

const COLUMNS = [
  { header: 'Folio*', width: 24 },
  { header: 'Conteo*', width: 14 },
  { header: 'Última modificación', width: 22 },
  { header: 'Último registro', width: 22 },
]

function styleBanner(
  sheet: ExcelJS.Worksheet,
  row: number,
  value: string,
  style: { size: number; bold?: boolean; fill: string; color: string },
): void {
  sheet.mergeCells(row, 1, row, COLUMNS.length)
  const cell = sheet.getCell(row, 1)
  cell.value = value
  cell.font = {
    name: FONT_NAME,
    size: style.size,
    bold: style.bold,
    color: { argb: style.color },
  }
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: style.fill },
  }
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
}

function configureHeaders(sheet: ExcelJS.Worksheet): void {
  COLUMNS.forEach((column, index) => {
    sheet.getColumn(index + 1).width = column.width
    const cell = sheet.getCell(HEADER_ROW, index + 1)
    cell.value = column.header
    cell.font = {
      name: FONT_NAME,
      size: 9,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    }
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E40AF' },
    }
    cell.alignment = { vertical: 'middle', horizontal: 'center' }
  })
  sheet.getColumn(1).numFmt = '@'
  sheet.getRow(HEADER_ROW).height = 32
  sheet.views = [{ state: 'frozen', ySplit: HEADER_ROW }]
}

export async function buildMediaUsageTemplate(db: Database): Promise<Buffer> {
  const options = await getMediaUsageOptions(db)
  const mediaTypeName = options.mediaType?.name ?? 'de medios'
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Nexa'
  workbook.title = 'Conteo de uso de medios'
  const sheet = workbook.addWorksheet(
    uniqueSheetName(`Uso ${mediaTypeName}`, new Set()),
  )
  styleBanner(sheet, 1, `Conteo de uso de medios · ${mediaTypeName}`, {
    size: 16,
    bold: true,
    fill: 'FF1E40AF',
    color: 'FFFFFFFF',
  })
  styleBanner(
    sheet,
    2,
    'Una fila por medio. Captura el folio y el conteo de usos; las columnas de fechas se llenan desde la aplicación.',
    {
      size: 9,
      fill: 'FFDBEAFE',
      color: 'FF1E40AF',
    },
  )
  sheet.getRow(1).height = 40
  sheet.getRow(2).height = 28
  configureHeaders(sheet)
  const data = await workbook.xlsx.writeBuffer()
  return Buffer.from(data)
}

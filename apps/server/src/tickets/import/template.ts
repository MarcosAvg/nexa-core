import ExcelJS from 'exceljs'

import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { loadImportCatalog, type ImportCatalog } from './catalog.js'
import {
  buildSheetColumns,
  HEADER_ROW,
  IMPORT_MAX_ROWS,
  IMPORT_SHEETS,
  IMPORT_SHEET_LABELS,
  type ImportColumn,
  type ImportSheet,
} from './contract.js'

const CATALOG_HEADERS = [
  'Unidades organizacionales',
  'Edificios',
  'Horarios',
  'Tipos de medio',
  'Acciones',
  'Destinos',
]

function addInstructions(workbook: ExcelJS.Workbook): void {
  const sheet = workbook.addWorksheet('Instrucciones')
  sheet.getColumn(1).width = 120
  sheet.getCell('A1').value = 'Plantilla de importación de tiquets'
  sheet.getCell('A1').font = { bold: true, size: 16 }
  sheet.getCell('A2').value =
    'Una fila por tiquet. No modifique la fila de encabezados (fila 4) ni agregue columnas.'
  sheet.getCell('A4').value = 'Hojas'
  sheet.getCell('A4').font = { bold: true }
  IMPORT_SHEETS.forEach((item, index) => {
    sheet.getCell(`A${5 + index}`).value =
      `${item.label}: importa tiquets de tipo ${item.key}.`
  })
  const start = 5 + IMPORT_SHEETS.length + 1
  sheet.getCell(`A${start}`).value = 'Reglas'
  sheet.getCell(`A${start}`).font = { bold: true }
  const rules = [
    'Los campos marcados con * son obligatorios.',
    'Las columnas de catálogo deben coincidir con los nombres de la hoja Catálogos.',
    'En Modificaciones, los campos vacíos no se modifican.',
    'Acciones de accesos: Reemplazar, Agregar o Quitar.',
    'Destino de medios: Devolver o Retirar.',
    'Los pisos se escriben separados por coma.',
    `Máximo ${IMPORT_MAX_ROWS} filas por archivo.`,
  ]
  rules.forEach((rule, index) => {
    sheet.getCell(`A${start + 1 + index}`).value = `- ${rule}`
  })
}

function addCatalogs(workbook: ExcelJS.Workbook, catalog: ImportCatalog): void {
  const sheet = workbook.addWorksheet('Catálogos')
  CATALOG_HEADERS.forEach((header, index) => {
    const cell = sheet.getCell(1, index + 1)
    cell.value = header
    cell.font = { bold: true }
    sheet.getColumn(index + 1).width = 28
  })
  const columns = [
    catalog.units.map((unit) => unit.name),
    catalog.buildings.map((building) => building.name),
    catalog.schedules.map((schedule) => schedule.name),
    catalog.mediaTypes.map((type) => type.name),
    ['Reemplazar', 'Agregar', 'Quitar'],
    ['Devolver', 'Retirar'],
  ]
  columns.forEach((values, index) => {
    values.forEach((value, valueIndex) => {
      sheet.getCell(valueIndex + 2, index + 1).value = value
    })
  })
  sheet.state = 'hidden'
}

function headerLabel(column: ImportColumn): string {
  return column.required ? `${column.label} *` : column.label
}

function addDataSheet(
  workbook: ExcelJS.Workbook,
  sheetKey: ImportSheet,
  catalog: ImportCatalog,
): void {
  const label = IMPORT_SHEET_LABELS[sheetKey]
  const sheet = workbook.addWorksheet(label)
  const columns = buildSheetColumns(sheetKey, catalog)
  sheet.getCell(1, 1).value = label
  sheet.getCell(1, 1).font = { bold: true, size: 14 }
  sheet.views = [{ state: 'frozen', ySplit: HEADER_ROW }]
  columns.forEach((column, index) => {
    const col = index + 1
    const cell = sheet.getCell(HEADER_ROW, col)
    cell.value = headerLabel(column)
    cell.font = { bold: true }
    cell.alignment = { wrapText: true, vertical: 'middle' }
    sheet.getColumn(col).width = Math.max(16, column.label.length + 4)
  })
}

export async function buildTicketImportTemplate(
  db: Database,
  actor: Actor,
): Promise<Buffer> {
  const catalog = await loadImportCatalog(db, actor)
  const workbook = new ExcelJS.Workbook()
  addInstructions(workbook)
  addCatalogs(workbook, catalog)
  for (const item of IMPORT_SHEETS) {
    addDataSheet(workbook, item.key, catalog)
  }
  const data = await workbook.xlsx.writeBuffer()
  return Buffer.from(data)
}

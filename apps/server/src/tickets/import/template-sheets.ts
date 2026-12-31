import type ExcelJS from 'exceljs'

import type { ImportCatalog } from './catalog.js'
import {
  buildSheetColumns,
  DATA_START_ROW,
  HEADER_ROW,
  IMPORT_MAX_ROWS,
  IMPORT_SHEET_LABELS,
  type ImportColumn,
  type ImportSheet,
} from './contract.js'
import type { CatalogRanges } from './template-catalogs.js'
import { SHEET_INFO } from './template-sheet-info.js'
import {
  addColumnHeaders,
  addGroupHeaders,
  addListValidation,
  addSheetBanner,
  addSheetTitle,
  colLetter,
  paintDataRows,
  setColumnWidths,
  SHEET_THEMES,
} from './template-style.js'

const IMPORT_LAST_ROW = DATA_START_ROW + IMPORT_MAX_ROWS - 1

const DIRECT_RANGES: Record<string, keyof CatalogRanges> = {
  organizationalUnitId: 'units',
  buildingId: 'buildings',
  baseFloorId: 'floors',
  scheduleId: 'schedules',
  mediaTypeId: 'mediaTypes',
  reason: 'reasons',
}

function dropdownFormula(
  column: ImportColumn,
  ranges: CatalogRanges,
  sheetKey: ImportSheet,
): string | null {
  if (column.field === 'mediaTypeId' && sheetKey === 'assignment') {
    return ranges.assignableMediaTypes
  }
  const direct = DIRECT_RANGES[column.field]
  if (direct) return ranges[direct]
  if (
    column.field.startsWith('mediaAction:') ||
    column.field.startsWith('specialAction:')
  ) {
    return ranges.actions
  }
  return null
}

function addValidations(
  sheet: ExcelJS.Worksheet,
  columns: ImportColumn[],
  ranges: CatalogRanges,
  sheetKey: ImportSheet,
): void {
  columns.forEach((column, index) => {
    const formula = dropdownFormula(column, ranges, sheetKey)
    if (formula) {
      addListValidation(sheet, index + 1, IMPORT_LAST_ROW, formula)
    }
  })
}

function addMultiValueNotes(
  sheet: ExcelJS.Worksheet,
  columns: ImportColumn[],
): void {
  columns.forEach((column, index) => {
    if (
      column.field.startsWith('floorAccess:') ||
      column.field.startsWith('specialAccess:')
    ) {
      sheet.getCell(HEADER_ROW, index + 1).note =
        'Escribe uno o varios valores separados por coma. Ejemplo: Piso 1, Piso 2'
    }
  })
}

export function addDataSheet(
  workbook: ExcelJS.Workbook,
  sheetKey: ImportSheet,
  catalog: ImportCatalog,
  ranges: CatalogRanges,
): void {
  const label = IMPORT_SHEET_LABELS[sheetKey]
  const info = SHEET_INFO[sheetKey]
  const theme = SHEET_THEMES[sheetKey]
  const columns = buildSheetColumns(sheetKey, catalog)
  const sheet = workbook.addWorksheet(label)
  sheet.properties.tabColor = { argb: theme.strong }
  sheet.views = [
    {
      state: 'frozen',
      xSplit: sheetKey === 'failure_report' ? 0 : 2,
      ySplit: HEADER_ROW,
      showGridLines: false,
    },
  ]
  setColumnWidths(sheet, columns)
  addSheetTitle(sheet, info.title, columns.length, theme)
  addSheetBanner(sheet, info.description, columns.length, theme)
  addGroupHeaders(sheet, columns)
  addColumnHeaders(sheet, columns)
  addMultiValueNotes(sheet, columns)
  paintDataRows(sheet, columns, IMPORT_LAST_ROW)
  addValidations(sheet, columns, ranges, sheetKey)
  sheet.autoFilter = `A${HEADER_ROW}:${colLetter(columns.length)}${HEADER_ROW}`
}

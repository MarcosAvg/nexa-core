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
  SHEET_ACCENTS,
} from './template-style.js'

const IMPORT_LAST_ROW = DATA_START_ROW + IMPORT_MAX_ROWS - 1

const DIRECT_RANGES: Record<string, keyof CatalogRanges> = {
  organizationalUnitId: 'units',
  buildingId: 'buildings',
  baseFloorId: 'floors',
  scheduleId: 'schedules',
  mediaTypeId: 'mediaTypes',
  specialAccesses: 'specialAccesses',
  failureUrgency: 'urgencies',
  specialAction: 'actions',
  mediaAction: 'destinations',
  oldMediaAction: 'destinations',
}

function dropdownFormula(
  column: ImportColumn,
  ranges: CatalogRanges,
): string | null {
  const direct = DIRECT_RANGES[column.field]
  if (direct) return ranges[direct]
  if (column.field.startsWith('mediaAction:')) return ranges.actions
  if (column.field.startsWith('floorAccess:')) return ranges.floors
  return null
}

function addValidations(
  sheet: ExcelJS.Worksheet,
  columns: ImportColumn[],
  ranges: CatalogRanges,
): void {
  columns.forEach((column, index) => {
    const formula = dropdownFormula(column, ranges)
    if (formula) {
      addListValidation(sheet, index + 1, IMPORT_LAST_ROW, formula)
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
  const accent = SHEET_ACCENTS[sheetKey]
  const columns = buildSheetColumns(sheetKey, catalog)
  const sheet = workbook.addWorksheet(label)
  sheet.properties.tabColor = { argb: accent }
  sheet.views = [
    {
      state: 'frozen',
      xSplit: sheetKey === 'failure_report' ? 0 : 2,
      ySplit: HEADER_ROW,
      showGridLines: false,
    },
  ]
  setColumnWidths(sheet, columns)
  addSheetTitle(sheet, info.title, columns.length, accent)
  addSheetBanner(sheet, info.description, columns.length, accent)
  addGroupHeaders(sheet, columns)
  addColumnHeaders(sheet, columns)
  paintDataRows(sheet, columns, IMPORT_LAST_ROW)
  addValidations(sheet, columns, ranges)
  sheet.autoFilter = `A${HEADER_ROW}:${colLetter(columns.length)}${HEADER_ROW}`
}

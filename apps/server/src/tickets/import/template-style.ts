import type ExcelJS from 'exceljs'

import {
  DATA_START_ROW,
  HEADER_ROW,
  type ImportColumn,
  type ImportSheet,
} from './contract.js'

const FONT_NAME = 'Aptos'

export const TEMPLATE_COLORS = {
  background: 'FFF5F6F8',
  card: 'FFFFFFFF',
  foreground: 'FF0F1926',
  muted: 'FFF0F5FA',
  mutedForeground: 'FF6A727D',
  border: 'FFE1E5E9',
  borderStrong: 'FFC0C4CB',
  primary: 'FF186CCE',
  accent: 'FFE8F1FE',
  accentForeground: 'FF0A3467',
  destructive: 'FFC30000',
  requiredFill: 'FFF9E5E5',
  dataRequiredFill: 'FFFCF4F4',
  dataRecommendedFill: 'FFF7FAFF',
  recommendedFill: 'FFE8F1FE',
  optionalFill: 'FFF5F6F8',
  noteFill: 'FFF8F0E3',
  success: 'FF007338',
  warning: 'FFA05D00',
  info: 'FF005EB3',
  violet: 'FF8E51FF',
} as const

export const SHEET_ACCENTS: Record<ImportSheet, string> = {
  creation: 'FF009B64',
  modification: 'FFDC8900',
  termination: 'FFFF2056',
  block: 'FF62748E',
  assignment: 'FF186CCE',
  failure_report: 'FF8E51FF',
  replacement: 'FF008BB3',
}

export function colLetter(col: number): string {
  let value = col
  let result = ''
  while (value > 0) {
    const remainder = (value - 1) % 26
    result = String.fromCharCode(65 + remainder) + result
    value = Math.floor((value - 1) / 26)
  }
  return result
}

function thinBorder(color = TEMPLATE_COLORS.border): Partial<ExcelJS.Borders> {
  const side = { style: 'thin' as const, color: { argb: color } }
  return { top: side, left: side, bottom: side, right: side }
}

export function addSheetTitle(
  sheet: ExcelJS.Worksheet,
  title: string,
  totalCols: number,
  accent: string,
): void {
  const last = colLetter(totalCols)
  sheet.mergeCells(`A1:${last}1`)
  const cell = sheet.getCell('A1')
  cell.value = title
  cell.font = {
    name: FONT_NAME,
    size: 15,
    bold: true,
    color: { argb: TEMPLATE_COLORS.foreground },
  }
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: TEMPLATE_COLORS.card },
  }
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  cell.border = {
    left: { style: 'medium', color: { argb: accent } },
    bottom: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
  }
  sheet.getRow(1).height = 38
}

export function addSheetBanner(
  sheet: ExcelJS.Worksheet,
  description: string,
  totalCols: number,
  accent: string,
): void {
  const last = colLetter(totalCols)
  sheet.mergeCells(`A2:${last}2`)
  const cell = sheet.getCell('A2')
  cell.value = description
  cell.font = {
    name: FONT_NAME,
    size: 9,
    color: { argb: TEMPLATE_COLORS.mutedForeground },
  }
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: TEMPLATE_COLORS.background },
  }
  cell.alignment = {
    vertical: 'middle',
    horizontal: 'left',
    wrapText: true,
    indent: 1,
  }
  cell.border = {
    left: { style: 'medium', color: { argb: accent } },
    bottom: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
  }
  sheet.getRow(2).height = 28
}

function styledGroupCell(
  sheet: ExcelJS.Worksheet,
  start: number,
  end: number,
  label: string,
): void {
  const range =
    start === end
      ? `${colLetter(start)}3:${colLetter(end)}3`
      : `${colLetter(start)}3:${colLetter(end)}3`
  if (start !== end) sheet.mergeCells(range)
  const cell = sheet.getCell(`${colLetter(start)}3`)
  cell.value = label.toUpperCase()
  cell.font = {
    name: FONT_NAME,
    size: 8,
    bold: true,
    color: { argb: TEMPLATE_COLORS.mutedForeground },
  }
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: TEMPLATE_COLORS.muted },
  }
  cell.alignment = { vertical: 'middle', horizontal: 'center' }
  cell.border = {
    top: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
    bottom: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
    left: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
    right: { style: 'medium', color: { argb: TEMPLATE_COLORS.borderStrong } },
  }
}

export function addGroupHeaders(
  sheet: ExcelJS.Worksheet,
  columns: ImportColumn[],
): void {
  let start = 1
  while (start <= columns.length) {
    const group = columns[start - 1]?.group ?? ''
    let end = start
    while (end < columns.length && (columns[end]?.group ?? '') === group) {
      end += 1
    }
    styledGroupCell(sheet, start, end, group)
    start = end + 1
  }
  sheet.getRow(3).height = 24
}

export function addColumnHeaders(
  sheet: ExcelJS.Worksheet,
  columns: ImportColumn[],
): void {
  columns.forEach((column, index) => {
    const cell = sheet.getCell(HEADER_ROW, index + 1)
    cell.value = column.required ? `${column.label} *` : column.label
    const fill = column.required
      ? TEMPLATE_COLORS.requiredFill
      : column.recommended
        ? TEMPLATE_COLORS.recommendedFill
        : TEMPLATE_COLORS.optionalFill
    const color = column.required
      ? TEMPLATE_COLORS.destructive
      : column.recommended
        ? TEMPLATE_COLORS.accentForeground
        : TEMPLATE_COLORS.mutedForeground
    cell.font = {
      name: FONT_NAME,
      size: 8,
      bold: true,
      color: { argb: color },
    }
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: fill },
    }
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'center',
      wrapText: true,
    }
    cell.border = thinBorder()
  })
  sheet.getRow(HEADER_ROW).height = 36
}

export function setColumnWidths(
  sheet: ExcelJS.Worksheet,
  columns: ImportColumn[],
): void {
  sheet.columns = columns.map((column) => ({
    width: column.width ?? Math.max(16, column.label.length + 2),
  }))
}

export function paintDataRows(
  sheet: ExcelJS.Worksheet,
  columns: ImportColumn[],
  lastRow: number,
): void {
  for (let rowNumber = DATA_START_ROW; rowNumber <= lastRow; rowNumber += 1) {
    columns.forEach((column, index) => {
      const cell = sheet.getCell(rowNumber, index + 1)
      const fill = column.required
        ? TEMPLATE_COLORS.dataRequiredFill
        : column.recommended
          ? TEMPLATE_COLORS.dataRecommendedFill
          : TEMPLATE_COLORS.card
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: fill },
      }
      cell.font = {
        name: FONT_NAME,
        size: 9,
        color: { argb: TEMPLATE_COLORS.foreground },
      }
      cell.alignment = { vertical: 'middle', horizontal: 'left' }
      cell.border = {
        bottom: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
        right: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
      }
    })
  }
}

export function addListValidation(
  sheet: ExcelJS.Worksheet,
  col: number,
  lastRow: number,
  formula: string,
): void {
  const letter = colLetter(col)
  sheet.dataValidations.add(`${letter}${DATA_START_ROW}:${letter}${lastRow}`, {
    type: 'list',
    allowBlank: true,
    formulae: [formula],
    showErrorMessage: true,
    errorStyle: 'stop',
    errorTitle: 'Valor inválido',
    error: 'Selecciona una opción de la lista desplegable.',
  })
}

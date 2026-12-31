import type ExcelJS from 'exceljs'

import {
  DATA_START_ROW,
  HEADER_ROW,
  type ImportColumn,
  type ImportSheet,
} from './contract.js'

const FONT_NAME = 'Aptos'

export const TEMPLATE_COLORS = {
  background: 'FFF8FAFC',
  card: 'FFFFFFFF',
  foreground: 'FF1E293B',
  muted: 'FFF1F5F9',
  mutedForeground: 'FF475569',
  border: 'FFCBD5E1',
  borderStrong: 'FF94A3B8',
  primary: 'FF1E40AF',
  section: 'FF0F172A',
  accent: 'FFDBEAFE',
  accentForeground: 'FF1D4ED8',
  destructive: 'FF991B1B',
  requiredFill: 'FFFEE2E2',
  dataRequiredFill: 'FFFEE2E2',
  dataRecommendedFill: 'FFEFF6FF',
  recommendedFill: 'FFEFF6FF',
  optionalFill: 'FFF8FAFC',
  noteFill: 'FFFFFBEB',
  success: 'FF065F46',
  warning: 'FF92400E',
  info: 'FF075985',
  violet: 'FF5B21B6',
} as const

export type SheetTheme = { strong: string; fill: string }

export const SHEET_THEMES: Record<ImportSheet, SheetTheme> = {
  creation: { strong: 'FF065F46', fill: 'FFD1FAE5' },
  modification: { strong: 'FF92400E', fill: 'FFFEF3C7' },
  termination: { strong: 'FF9D174D', fill: 'FFFCE7F3' },
  block: { strong: 'FF334155', fill: 'FFF1F5F9' },
  assignment: { strong: 'FF075985', fill: 'FFE0F2FE' },
  failure_report: { strong: 'FF5B21B6', fill: 'FFEDE9FE' },
  replacement: { strong: 'FF9A3412', fill: 'FFFED7AA' },
}

export const SHEET_ACCENTS: Record<ImportSheet, string> = {
  creation: SHEET_THEMES.creation.strong,
  modification: SHEET_THEMES.modification.strong,
  termination: SHEET_THEMES.termination.strong,
  block: SHEET_THEMES.block.strong,
  assignment: SHEET_THEMES.assignment.strong,
  failure_report: SHEET_THEMES.failure_report.strong,
  replacement: SHEET_THEMES.replacement.strong,
}

type GroupTheme = { fill: string; color: string }

const GROUP_THEMES: Record<string, GroupTheme> = {
  Identificación: { fill: 'FFDBEAFE', color: 'FF1E40AF' },
  'Datos personales': { fill: 'FFE0F2FE', color: 'FF075985' },
  Ubicación: { fill: 'FFF1F5F9', color: 'FF334155' },
  Puesto: { fill: 'FFF1F5F9', color: 'FF334155' },
  Jornada: { fill: 'FFD1FAE5', color: 'FF065F46' },
  'Accesos especiales': { fill: 'FFEDE9FE', color: 'FF5B21B6' },
  Acción: { fill: 'FFFCE7F3', color: 'FF9D174D' },
  Medio: { fill: 'FFFEF3C7', color: 'FF92400E' },
  'Medio solicitado': { fill: 'FFE0F2FE', color: 'FF075985' },
  Falla: { fill: 'FFEDE9FE', color: 'FF5B21B6' },
  Notas: { fill: 'FFF1F5F9', color: 'FF334155' },
}

const MEDIA_GROUP_THEMES: GroupTheme[] = [
  { fill: 'FFFEF3C7', color: 'FF92400E' },
  { fill: 'FFE0F2FE', color: 'FF075985' },
]

function groupTheme(group: string, mediaIndex: number): GroupTheme {
  const exact = GROUP_THEMES[group]
  if (exact) return exact
  if (group.startsWith('Accesos ')) {
    return (
      MEDIA_GROUP_THEMES[mediaIndex % MEDIA_GROUP_THEMES.length] ?? {
        fill: TEMPLATE_COLORS.muted,
        color: TEMPLATE_COLORS.mutedForeground,
      }
    )
  }
  return {
    fill: TEMPLATE_COLORS.muted,
    color: TEMPLATE_COLORS.mutedForeground,
  }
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
  theme: SheetTheme,
): void {
  const last = colLetter(totalCols)
  sheet.mergeCells(`A1:${last}1`)
  const cell = sheet.getCell('A1')
  cell.value = title
  cell.font = {
    name: FONT_NAME,
    size: 16,
    bold: true,
    color: { argb: TEMPLATE_COLORS.card },
  }
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: theme.strong },
  }
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  cell.border = {
    bottom: { style: 'medium', color: { argb: theme.strong } },
  }
  sheet.getRow(1).height = 40
}

export function addSheetBanner(
  sheet: ExcelJS.Worksheet,
  description: string,
  totalCols: number,
  theme: SheetTheme,
): void {
  const last = colLetter(totalCols)
  sheet.mergeCells(`A2:${last}2`)
  const cell = sheet.getCell('A2')
  cell.value = description
  cell.font = {
    name: FONT_NAME,
    size: 9,
    color: { argb: theme.strong },
  }
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: theme.fill },
  }
  cell.alignment = {
    vertical: 'middle',
    horizontal: 'left',
    wrapText: true,
    indent: 1,
  }
  cell.border = {
    bottom: { style: 'thin', color: { argb: theme.strong } },
  }
  sheet.getRow(2).height = 28
}

function styledGroupCell(
  sheet: ExcelJS.Worksheet,
  input: { start: number; end: number; label: string; theme: GroupTheme },
): void {
  const { start, end, label, theme } = input
  const range = `${colLetter(start)}3:${colLetter(end)}3`
  if (start !== end) sheet.mergeCells(range)
  const cell = sheet.getCell(`${colLetter(start)}3`)
  cell.value = label.toUpperCase()
  cell.font = {
    name: FONT_NAME,
    size: 8,
    bold: true,
    color: { argb: theme.color },
  }
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: theme.fill },
  }
  cell.alignment = { vertical: 'middle', horizontal: 'center' }
  cell.border = {
    top: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
    bottom: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
    left: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
    right: { style: 'medium', color: { argb: TEMPLATE_COLORS.card } },
  }
}

export function addGroupHeaders(
  sheet: ExcelJS.Worksheet,
  columns: ImportColumn[],
): void {
  let start = 1
  let mediaIndex = 0
  while (start <= columns.length) {
    const group = columns[start - 1]?.group ?? ''
    let end = start
    while (end < columns.length && (columns[end]?.group ?? '') === group) {
      end += 1
    }
    const theme = groupTheme(group, mediaIndex)
    if (!GROUP_THEMES[group] && group.startsWith('Accesos ')) mediaIndex += 1
    styledGroupCell(sheet, { start, end, label: group, theme })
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
          : TEMPLATE_COLORS.optionalFill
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

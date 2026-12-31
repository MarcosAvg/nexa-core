import type ExcelJS from 'exceljs'

import { wrappedLineCount } from './style.js'
import type { ExportTheme, ExportTone } from './style.js'

export type ExportColumn<T> = {
  group: string
  header: string
  width?: number
  value: (row: T) => ExcelJS.CellValue
  numFmt?: string
  align?: 'left' | 'center' | 'right'
  tone?: (row: T) => ExportTone | undefined
}

export type ExportSheet<T> = {
  name: string
  title: string
  subtitle: string
  theme: ExportTheme
  columns: ExportColumn<T>[]
  rows: T[]
  freezeColumns?: number
}

export function columnWidths<T>(columns: ExportColumn<T>[]): number[] {
  return columns.map(
    (column) => column.width ?? Math.max(14, column.header.length + 2),
  )
}

export function rowHeight<T>(
  row: T,
  input: ExportSheet<T>,
  widths: number[],
): number {
  let maxLines = 1
  input.columns.forEach((column, index) => {
    const value = column.value(row)
    const text = value instanceof Date || value == null ? '' : String(value)
    if (!text) return
    const charsPerLine = Math.max(1, (widths[index] ?? 12) * 0.85)
    maxLines = Math.max(maxLines, wrappedLineCount(text, charsPerLine))
  })
  return Math.min(160, Math.max(22, 18 + (maxLines - 1) * 12))
}

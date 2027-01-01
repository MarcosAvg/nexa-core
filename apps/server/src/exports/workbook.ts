import ExcelJS from 'exceljs'

import {
  EXPORT_BORDER,
  EXPORT_CARD,
  EXPORT_FONT,
  EXPORT_FOREGROUND,
  EXPORT_META_BG,
  EXPORT_META_FG,
  EXPORT_SEPARATOR,
  EXPORT_TITLE_BG,
  groupThemeAt,
  metaRowHeight,
  TONE_STYLES,
  type GroupTheme,
} from './style.js'
import {
  columnWidths,
  rowHeight,
  type ExportColumn,
  type ExportSheet,
} from './layout.js'

export const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

type GroupRange = {
  label: string
  start: number
  end: number
  theme: GroupTheme
}

const TITLE_ROW = 1
const META_ROW = 2
const GROUP_ROW = 3
const HEADER_ROW = 4
const DATA_START_ROW = 5

function groupRanges<T>(columns: ExportColumn<T>[]): GroupRange[] {
  const ranges: GroupRange[] = []
  let start = 0
  while (start < columns.length) {
    const label = columns[start]?.group ?? ''
    let end = start
    while (end + 1 < columns.length && columns[end + 1]?.group === label) {
      end += 1
    }
    ranges.push({
      label,
      start,
      end,
      theme: groupThemeAt(ranges.length),
    })
    start = end + 1
  }
  return ranges
}

function paintTitle<T>(sheet: ExcelJS.Worksheet, input: ExportSheet<T>) {
  const last = Math.max(1, input.columns.length)
  sheet.mergeCells(TITLE_ROW, 1, TITLE_ROW, last)
  const title = sheet.getCell(TITLE_ROW, 1)
  title.value = input.title
  title.font = {
    name: EXPORT_FONT,
    size: 16,
    bold: true,
    color: { argb: EXPORT_CARD },
  }
  title.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: EXPORT_TITLE_BG },
  }
  title.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  sheet.getRow(TITLE_ROW).height = 40

  sheet.mergeCells(META_ROW, 1, META_ROW, last)
  const meta = sheet.getCell(META_ROW, 1)
  meta.value = input.subtitle
  meta.font = {
    name: EXPORT_FONT,
    size: 9,
    color: { argb: EXPORT_META_FG },
  }
  meta.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: EXPORT_META_BG },
  }
  meta.alignment = {
    vertical: 'middle',
    horizontal: 'left',
    wrapText: true,
    indent: 1,
  }
  meta.border = {
    bottom: { style: 'thin', color: { argb: EXPORT_BORDER } },
  }
  const totalWidth = columnWidths(input.columns).reduce(
    (sum, width) => sum + width,
    0,
  )
  sheet.getRow(META_ROW).height = metaRowHeight(input.subtitle, totalWidth)
}

function groupBorders(isEnd: boolean): Partial<ExcelJS.Borders> {
  const thin = { style: 'thin' as const, color: { argb: EXPORT_BORDER } }
  return {
    top: thin,
    bottom: thin,
    left: thin,
    right: {
      style: isEnd ? 'medium' : 'thin',
      color: { argb: isEnd ? EXPORT_SEPARATOR : EXPORT_BORDER },
    },
  }
}

function paintGroups(
  sheet: ExcelJS.Worksheet,
  ranges: GroupRange[],
  totalCols: number,
) {
  for (const range of ranges) {
    const last = range.end + 1
    if (range.start !== range.end) {
      sheet.mergeCells(GROUP_ROW, range.start + 1, GROUP_ROW, range.end + 1)
    }
    const cell = sheet.getCell(GROUP_ROW, range.start + 1)
    cell.value = range.label.toUpperCase()
    cell.font = {
      name: EXPORT_FONT,
      size: 9,
      bold: true,
      color: { argb: range.theme.sub },
    }
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: range.theme.head },
    }
    cell.alignment = { vertical: 'middle', horizontal: 'center' }
    cell.border = groupBorders(last === totalCols)
  }
  sheet.getRow(GROUP_ROW).height = 24
}

function paintColumnHeaders<T>(
  sheet: ExcelJS.Worksheet,
  input: ExportSheet<T>,
  ranges: GroupRange[],
) {
  const themes: GroupTheme[] = []
  const groupEnds = new Set<number>()
  for (const range of ranges) {
    groupEnds.add(range.end)
    for (let index = range.start; index <= range.end; index += 1) {
      themes[index] = range.theme
    }
  }
  input.columns.forEach((column, index) => {
    const theme = themes[index] ?? groupThemeAt(0)
    const cell = sheet.getCell(HEADER_ROW, index + 1)
    cell.value = column.header
    cell.font = {
      name: EXPORT_FONT,
      size: 8,
      bold: true,
      color: { argb: EXPORT_CARD },
    }
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: theme.sub },
    }
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'center',
      wrapText: true,
    }
    cell.border = {
      bottom: { style: 'medium', color: { argb: EXPORT_CARD } },
      right: {
        style: groupEnds.has(index) ? 'medium' : 'thin',
        color: {
          argb: groupEnds.has(index) ? EXPORT_SEPARATOR : EXPORT_CARD,
        },
      },
    }
    sheet.getColumn(index + 1).width =
      column.width ?? Math.max(14, column.header.length + 2)
  })
  sheet.getRow(HEADER_ROW).height = 36
}

function dataCellBorders(isGroupEnd: boolean): Partial<ExcelJS.Borders> {
  return {
    bottom: { style: 'thin', color: { argb: EXPORT_BORDER } },
    right: {
      style: isGroupEnd ? 'medium' : 'thin',
      color: { argb: isGroupEnd ? EXPORT_SEPARATOR : EXPORT_BORDER },
    },
  }
}

function paintRows<T>(
  sheet: ExcelJS.Worksheet,
  input: ExportSheet<T>,
  ranges: GroupRange[],
) {
  const themes: GroupTheme[] = []
  const groupEnds = new Set<number>()
  for (const range of ranges) {
    groupEnds.add(range.end)
    for (let index = range.start; index <= range.end; index += 1) {
      themes[index] = range.theme
    }
  }
  const widths = input.columns.map(
    (column, index) => sheet.getColumn(index + 1).width ?? 14,
  )
  input.rows.forEach((row, rowIndex) => {
    const sheetRow = sheet.getRow(DATA_START_ROW + rowIndex)
    input.columns.forEach((column, columnIndex) => {
      const cell = sheetRow.getCell(columnIndex + 1)
      const theme = themes[columnIndex] ?? groupThemeAt(0)
      const tone = column.tone?.(row)
      cell.value = column.value(row) ?? ''
      if (column.numFmt) cell.numFmt = column.numFmt
      cell.font = {
        name: EXPORT_FONT,
        size: 9,
        bold: Boolean(tone),
        color: { argb: tone ? TONE_STYLES[tone].fg : EXPORT_FOREGROUND },
      }
      cell.alignment = {
        vertical: 'middle',
        horizontal: column.align ?? 'center',
        wrapText: true,
      }
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: tone ? TONE_STYLES[tone].bg : theme.fill },
      }
      cell.border = dataCellBorders(groupEnds.has(columnIndex))
    })
    sheetRow.height = rowHeight(row, input, widths)
  })
}

function configureSheet<T>(sheet: ExcelJS.Worksheet, input: ExportSheet<T>) {
  const last = Math.max(1, input.columns.length)
  sheet.views = [
    {
      state: 'frozen',
      ySplit: HEADER_ROW,
      xSplit: input.freezeColumns ?? 1,
    },
  ]
  sheet.autoFilter = {
    from: { row: HEADER_ROW, column: 1 },
    to: { row: HEADER_ROW, column: last },
  }
  sheet.properties.tabColor = { argb: input.theme.strong }
  sheet.pageSetup = {
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: `${TITLE_ROW}:${HEADER_ROW}`,
    margins: {
      left: 0.4,
      right: 0.4,
      top: 0.5,
      bottom: 0.5,
      header: 0.3,
      footer: 0.3,
    },
  }
  sheet.headerFooter.oddFooter = 'Nexa · Página &P de &N'
}

export function addExportSheet<T>(
  workbook: ExcelJS.Workbook,
  input: ExportSheet<T>,
): void {
  const sheet = workbook.addWorksheet(input.name)
  const ranges = groupRanges(input.columns)
  paintTitle(sheet, input)
  paintGroups(sheet, ranges, Math.max(1, input.columns.length))
  paintColumnHeaders(sheet, input, ranges)
  paintRows(sheet, input, ranges)
  configureSheet(sheet, input)
}

export async function buildExportWorkbook<T>(
  input: ExportSheet<T>,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Nexa'
  workbook.title = input.title
  addExportSheet(workbook, input)
  return Buffer.from(await workbook.xlsx.writeBuffer())
}

export function exportFileName(
  prefix: string,
  extension: 'xlsx' | 'zip' = 'xlsx',
): string {
  return `${prefix}_${new Date().toISOString().slice(0, 10)}.${extension}`
}

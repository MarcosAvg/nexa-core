import type { ExportColumn, ExportSheet } from './layout.js'
import { buildExportWorkbookMany } from './multi-workbook.js'
import { EXPORT_THEMES, exportSubtitle, type ExportTone } from './style.js'

export type ConflictReportRow = {
  sheet: string
  label: string
  rowNumber: number
  status: string
  selected: boolean
  summary: string
  issues: string[]
  candidates: string[]
  entries: Array<{ label: string; value: string }>
  changes: Array<{ label: string; current: string; next: string }>
  accessChanges: Array<{ label: string; added: string[]; removed: string[] }>
  duplicateTickets: string[]
}

export type ConflictReportInput = {
  title: string
  fileName: string
  organizationName: string
  timezone: string
  rows: ConflictReportRow[]
}

type SummaryRow = { indicator: string; value: string | number }

const STATUS_LABELS: Record<string, string> = {
  ready: 'Lista',
  warning: 'Con advertencia',
  needs_resolution: 'Requiere decisión',
  error: 'Con error',
}

function displayStatus(status: string): string {
  return STATUS_LABELS[status] ?? status
}

function rowSection(row: ConflictReportRow): string {
  return row.label || row.sheet
}

function statusTone(status: string): ExportTone | undefined {
  const label = displayStatus(status)
  if (label === 'Lista') return 'success'
  if (label === 'Con advertencia' || label === 'Requiere decisión') {
    return 'warning'
  }
  if (label === 'Con error') return 'danger'
  return undefined
}

function joinLines(items: string[]): string {
  return items.length > 0 ? items.join('\n') : '—'
}

function formatEntries(entries: ConflictReportRow['entries']): string {
  return joinLines(entries.map((entry) => `${entry.label}: ${entry.value}`))
}

function formatChanges(changes: ConflictReportRow['changes']): string {
  return joinLines(
    changes.map(
      (change) => `${change.label}: ${change.current} → ${change.next}`,
    ),
  )
}

function formatAccessChanges(
  changes: ConflictReportRow['accessChanges'],
): string {
  return joinLines(
    changes.map((change) => {
      const parts: string[] = []
      if (change.added.length > 0) {
        parts.push(`Se añaden: ${change.added.join(', ')}`)
      }
      if (change.removed.length > 0) {
        parts.push(`Se quitan: ${change.removed.join(', ')}`)
      }
      return `${change.label}: ${parts.join(' · ') || 'Sin cambios'}`
    }),
  )
}

function breakdownRows(rows: ConflictReportRow[]): SummaryRow[] {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const key = `${rowSection(row)} · ${displayStatus(row.status)}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts.entries()].map(([indicator, value]) => ({
    indicator,
    value,
  }))
}

function countStatus(rows: ConflictReportRow[], label: string): number {
  return rows.filter((row) => displayStatus(row.status) === label).length
}

function summaryRows(input: ConflictReportInput): SummaryRow[] {
  const { rows } = input
  return [
    { indicator: 'Archivo', value: input.fileName },
    { indicator: 'Total de filas', value: rows.length },
    {
      indicator: 'Seleccionadas',
      value: rows.filter((row) => row.selected).length,
    },
    { indicator: 'Listas', value: countStatus(rows, 'Lista') },
    {
      indicator: 'Con advertencia',
      value: countStatus(rows, 'Con advertencia'),
    },
    {
      indicator: 'Requieren decisión',
      value: countStatus(rows, 'Requiere decisión'),
    },
    { indicator: 'Con error', value: countStatus(rows, 'Con error') },
    ...breakdownRows(rows),
  ]
}

function summaryColumns(): ExportColumn<SummaryRow>[] {
  return [
    {
      group: 'Resumen',
      header: 'Indicador',
      width: 44,
      value: (row) => row.indicator,
      align: 'left',
    },
    {
      group: 'Resumen',
      header: 'Valor',
      width: 32,
      value: (row) => row.value,
      align: 'left',
    },
  ]
}

function originColumns(): ExportColumn<ConflictReportRow>[] {
  return [
    {
      group: 'Origen',
      header: 'Hoja',
      width: 18,
      value: rowSection,
    },
    {
      group: 'Origen',
      header: 'Fila',
      width: 8,
      value: (row) => row.rowNumber,
      align: 'center',
    },
    {
      group: 'Origen',
      header: 'Estado',
      width: 18,
      value: (row) => displayStatus(row.status),
      tone: (row) => statusTone(row.status),
    },
    {
      group: 'Origen',
      header: 'Seleccionada',
      width: 13,
      value: (row) => (row.selected ? 'Sí' : 'No'),
      align: 'center',
    },
  ]
}

function analysisColumns(): ExportColumn<ConflictReportRow>[] {
  return [
    {
      group: 'Análisis',
      header: 'Resumen',
      width: 32,
      value: (row) => row.summary,
      align: 'left',
    },
    {
      group: 'Análisis',
      header: 'Conflictos',
      width: 42,
      value: (row) => joinLines(row.issues),
      tone: (row) => (row.issues.length > 0 ? 'danger' : undefined),
      align: 'left',
    },
    {
      group: 'Análisis',
      header: 'Candidatos',
      width: 34,
      value: (row) => joinLines(row.candidates),
      align: 'left',
    },
  ]
}

function contentColumns(): ExportColumn<ConflictReportRow>[] {
  return [
    {
      group: 'Contenido',
      header: 'Datos capturados',
      width: 40,
      value: (row) => formatEntries(row.entries),
      align: 'left',
    },
    {
      group: 'Contenido',
      header: 'Cambios',
      width: 40,
      value: (row) => formatChanges(row.changes),
      align: 'left',
    },
    {
      group: 'Contenido',
      header: 'Accesos',
      width: 40,
      value: (row) => formatAccessChanges(row.accessChanges),
      align: 'left',
    },
    {
      group: 'Contenido',
      header: 'Tiquets duplicados',
      width: 30,
      value: (row) => joinLines(row.duplicateTickets),
      align: 'left',
    },
  ]
}

function detailColumns(): ExportColumn<ConflictReportRow>[] {
  return [...originColumns(), ...analysisColumns(), ...contentColumns()]
}

export async function buildConflictReportWorkbook(
  input: ConflictReportInput,
): Promise<Buffer> {
  const subtitle = exportSubtitle({
    organizationName: input.organizationName,
    timezone: input.timezone,
    count: input.rows.length,
    noun: input.rows.length === 1 ? 'fila' : 'filas',
    filters: [`Archivo: ${input.fileName}`, `Zona horaria: ${input.timezone}`],
  })
  const sheets = [
    {
      name: 'Resumen',
      title: `${input.title} · Resumen`,
      subtitle,
      theme: EXPORT_THEMES.imports,
      columns: summaryColumns(),
      rows: summaryRows(input),
      freezeColumns: 1,
    },
    {
      name: 'Detalle',
      title: `${input.title} · Detalle`,
      subtitle,
      theme: EXPORT_THEMES.imports,
      columns: detailColumns(),
      rows: input.rows,
      freezeColumns: 2,
    },
  ] as unknown as Array<ExportSheet<unknown>>
  return buildExportWorkbookMany(input.title, sheets)
}

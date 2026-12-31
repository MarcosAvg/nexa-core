import {
  IMPORT_SHEETS,
  type ImportDecisions,
  type ImportRowDto,
  type ImportRowStatus,
  type ImportSheet,
} from '../import-schemas'

export const importRowStatusLabels: Record<ImportRowStatus, string> = {
  ready: 'Lista para importar',
  warning: 'Con advertencia',
  needs_resolution: 'Requiere decisión',
  error: 'Con error',
}

export function isImportRowSelectable(row: ImportRowDto): boolean {
  return row.status !== 'error'
}

export function groupImportRows(
  rows: ImportRowDto[],
): Array<{ sheet: ImportSheet; rows: ImportRowDto[] }> {
  const groups: Array<{ sheet: ImportSheet; rows: ImportRowDto[] }> = []
  for (const sheet of IMPORT_SHEETS) {
    const sheetRows = rows.filter((row) => row.sheet === sheet)
    if (sheetRows.length > 0) groups.push({ sheet, rows: sheetRows })
  }
  return groups
}

export function reconcileImportSelection(
  rows: ImportRowDto[],
  selected: Set<string>,
): Set<string> {
  const byKey = new Map(rows.map((row) => [row.key, row]))
  const next = new Set<string>()
  for (const key of selected) {
    const row = byKey.get(key)
    if (row && isImportRowSelectable(row)) next.add(key)
  }
  return next
}

export function importSelectionCounts(
  rows: ImportRowDto[],
  selected: Set<string>,
): {
  selected: number
  ready: number
  warning: number
  needsResolution: number
  error: number
} {
  const count = (status: ImportRowStatus) =>
    rows.filter((row) => row.status === status).length
  return {
    selected: selected.size,
    ready: count('ready'),
    warning: count('warning'),
    needsResolution: count('needs_resolution'),
    error: count('error'),
  }
}

export function needsPersonDecision(
  row: ImportRowDto,
  decisions: ImportDecisions,
): boolean {
  if (row.status !== 'needs_resolution') return false
  return !decisions[row.key]?.targetPersonId
}

export function canCommitImport(
  rows: ImportRowDto[],
  selected: Set<string>,
  decisions: ImportDecisions,
): boolean {
  if (selected.size === 0) return false
  const byKey = new Map(rows.map((row) => [row.key, row]))
  for (const key of selected) {
    const row = byKey.get(key)
    if (!row || !isImportRowSelectable(row)) return false
    if (needsPersonDecision(row, decisions)) return false
  }
  return true
}

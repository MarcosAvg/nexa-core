import { filterList } from '../exports/filters.js'
import type { ExportSheet } from '../exports/layout.js'
import { EXPORT_THEMES, exportSubtitle } from '../exports/style.js'
import {
  buildSummaryRows,
  directoryColumns,
  summaryColumns,
  unmatchedColumns,
  type SummaryRow,
} from './export-columns.js'
import type {
  MatchedUsageRow,
  MediaUsagePreviewDto,
  UnmatchedUsageRow,
} from './service.js'
import type { UsageInput } from './schemas.js'

export type ExportSettings = {
  organizationName: string
  timezone: string
}

type SheetContext = {
  data: MediaUsagePreviewDto
  input: UsageInput
  settings: ExportSettings
  threshold: number
  unitLabel?: string
}

type BaseSheetInput = SheetContext & {
  name: string
  title: string
}

export type UsageSheetParams = SheetContext & {
  matched: MatchedUsageRow[]
}

function sheetSubtitle(
  context: SheetContext,
  count: number,
  noun: string,
): string {
  const filters = filterList([
    `Umbral: ${context.threshold}`,
    context.input.creationLimitDate
      ? `Creado hasta: ${context.input.creationLimitDate}`
      : null,
    context.input.inactivityLimitDate
      ? `Inactividad al: ${context.input.inactivityLimitDate}`
      : null,
    context.unitLabel ? `Unidad: ${context.unitLabel}` : null,
  ])
  return exportSubtitle({
    organizationName: context.settings.organizationName,
    timezone: context.settings.timezone,
    count,
    noun,
    filters,
  })
}

function summarySheet(
  input: BaseSheetInput & { rows: SummaryRow[] },
): ExportSheet<SummaryRow> {
  return {
    name: input.name,
    title: input.title,
    subtitle: sheetSubtitle(input, input.rows.length, 'indicadores'),
    theme: EXPORT_THEMES.usage,
    freezeColumns: 1,
    columns: summaryColumns(),
    rows: input.rows,
  }
}

function matchedSheet(
  input: BaseSheetInput & { rows: MatchedUsageRow[] },
): ExportSheet<MatchedUsageRow> {
  return {
    name: input.name,
    title: input.title,
    subtitle: sheetSubtitle(input, input.rows.length, 'medios'),
    theme: EXPORT_THEMES.usage,
    freezeColumns: 2,
    columns: directoryColumns(),
    rows: input.rows,
  }
}

function unmatchedSheet(
  input: BaseSheetInput & { rows: UnmatchedUsageRow[] },
): ExportSheet<UnmatchedUsageRow> {
  return {
    name: input.name,
    title: input.title,
    subtitle: sheetSubtitle(input, input.rows.length, 'folios'),
    theme: EXPORT_THEMES.usage,
    freezeColumns: 1,
    columns: unmatchedColumns(),
    rows: input.rows,
  }
}

export function buildUsageSheets(
  params: UsageSheetParams,
): Array<ExportSheet<unknown>> {
  const context: SheetContext = {
    data: params.data,
    input: params.input,
    settings: params.settings,
    threshold: params.threshold,
    unitLabel: params.unitLabel,
  }
  const summary = summarySheet({
    ...context,
    name: 'Resumen',
    title: 'Resumen · Conteo de uso',
    rows: buildSummaryRows({
      data: params.data,
      input: params.input,
      matched: params.matched,
      threshold: params.threshold,
    }),
  })
  const directory = matchedSheet({
    ...context,
    name: 'Directorio con conteo',
    title: 'Directorio con conteo',
    rows: params.matched,
  })
  const lowUse = matchedSheet({
    ...context,
    name: 'Bajo uso',
    title: 'Bajo uso',
    rows: params.matched.filter((row) => row.usageLevel === 'bajo'),
  })
  const unmatched = unmatchedSheet({
    ...context,
    name: 'No encontrados',
    title: 'No encontrados',
    rows: params.data.unmatched,
  })
  return [summary, directory, lowUse, unmatched] as unknown as Array<
    ExportSheet<unknown>
  >
}

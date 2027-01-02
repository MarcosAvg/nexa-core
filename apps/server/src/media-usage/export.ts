import type { Actor } from '../auth/authorization.js'
import type { Database } from '../db/client.js'
import { getInstanceSettings } from '../documents/settings.js'
import { buildExportWorkbookMany } from '../exports/multi-workbook.js'
import { safeFilePart, uniqueFilePart, zipBuffers } from '../exports/units.js'
import { exportFileName } from '../exports/workbook.js'
import { AppError } from '../http/errors.js'
import { buildUsageSheets, type ExportSettings } from './export-sheets.js'
import type { UsageExportInput, UsageInput } from './schemas.js'
import {
  resolveUsageData,
  type MatchedUsageRow,
  type MediaUsagePreviewDto,
} from './service.js'

type UsageWorkbookInput = {
  data: MediaUsagePreviewDto
  input: UsageInput
  settings: ExportSettings
  matched: MatchedUsageRow[]
  unitLabel?: string
}

type UnitGroup = {
  unitId: string
  unitName: string
  rows: MatchedUsageRow[]
}

export function usageExportFileName(mediaTypeName: string): string {
  return exportFileName(`Uso_${safeFilePart(mediaTypeName)}`)
}

export function usageZipFileName(mediaTypeName: string): string {
  return exportFileName(`Uso_${safeFilePart(mediaTypeName)}_Por_Unidad`, 'zip')
}

async function buildUsageWorkbook(input: UsageWorkbookInput): Promise<Buffer> {
  const sheets = buildUsageSheets({
    data: input.data,
    input: input.input,
    settings: input.settings,
    threshold: input.data.threshold,
    matched: input.matched,
    unitLabel: input.unitLabel,
  })
  return buildExportWorkbookMany(
    `Uso de medios · ${input.data.mediaType.name}`,
    sheets,
  )
}

function unitLabelFor(data: MediaUsagePreviewDto, unitId: string): string {
  const row = data.matched.find((item) => item.organizationalUnitId === unitId)
  return row?.organizationalUnitName ?? unitId
}

export async function buildMediaUsageExport(
  db: Database,
  actor: Actor,
  input: UsageExportInput,
  options?: { organizationalUnitId?: string },
): Promise<Buffer> {
  const data = await resolveUsageData(db, actor, input)
  const settings = await getInstanceSettings(db)
  const unitId = options?.organizationalUnitId ?? input.organizationalUnitId
  const matched = unitId
    ? data.matched.filter((row) => row.organizationalUnitId === unitId)
    : data.matched
  return buildUsageWorkbook({
    data,
    input,
    settings,
    matched,
    unitLabel: unitId ? unitLabelFor(data, unitId) : undefined,
  })
}

function groupByUnit(rows: MatchedUsageRow[]): UnitGroup[] {
  const groups = new Map<string, UnitGroup>()
  for (const row of rows) {
    const current = groups.get(row.organizationalUnitId)
    if (current) {
      current.rows.push(row)
    } else {
      groups.set(row.organizationalUnitId, {
        unitId: row.organizationalUnitId,
        unitName: row.organizationalUnitName,
        rows: [row],
      })
    }
  }
  return [...groups.values()].sort(
    (left, right) =>
      left.unitName.localeCompare(right.unitName, 'es') ||
      left.unitId.localeCompare(right.unitId),
  )
}

export async function buildMediaUsageZip(
  db: Database,
  actor: Actor,
  input: UsageInput,
): Promise<Buffer> {
  const data = await resolveUsageData(db, actor, input)
  if (data.matched.length === 0) {
    throw new AppError(
      422,
      'no_usage_matches',
      'No hay coincidencias para exportar',
    )
  }
  const settings = await getInstanceSettings(db)
  const mediaSlug = safeFilePart(data.mediaType.name)
  const usedSlugs = new Set<string>()
  const files = await Promise.all(
    groupByUnit(data.matched).map(async (group) => {
      const unitSlug = uniqueFilePart(group.unitName, usedSlugs)
      const buffer = await buildUsageWorkbook({
        data,
        input,
        settings,
        matched: group.rows,
        unitLabel: group.unitName,
      })
      return {
        name: exportFileName(`Uso_${mediaSlug}_${unitSlug}`),
        buffer,
      }
    }),
  )
  return zipBuffers(files)
}

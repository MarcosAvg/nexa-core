import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaScopeCondition,
  personnelScopeCondition,
  type Scope,
} from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { valueIn } from '../db/filters.js'
import { AppError } from '../http/errors.js'
import { getMediaUsageOptions } from './options.js'
import { parseUsageWorkbook } from './parser.js'
import {
  usageLevel,
  usageSummary,
  type UsageDuplicate,
  type UsageEntry,
  type UsageLevel,
} from './usage-rules.js'
import type { UsageInput } from './schemas.js'

export type { UsageDuplicate, UsageEntry, UsageLevel } from './usage-rules.js'

export type MatchedUsageRow = {
  personId: string
  firstName: string
  lastName: string
  employeeNumber: string | null
  email: string | null
  organizationalUnitId: string
  organizationalUnitName: string
  buildingId: string
  buildingName: string
  baseFloorId: string
  baseFloorName: string
  administrativeStatus: string
  mediaId: string
  mediaIdentifier: string | null
  mediaStatus: string
  count: number
  daysInactive: number | null
  usageLevel: UsageLevel
}

export type UnmatchedUsageRow = {
  folio: string
  count: number
  daysInactive: number | null
}

export type MediaUsagePreviewDto = {
  mediaType: { id: string; name: string }
  threshold: number
  totalRows: number
  uniqueFolios: number
  matchedCount: number
  unmatchedCount: number
  totalUses: number
  averageUses: number
  lowUseCount: number
  noUseCount: number
  duplicates: UsageDuplicate[]
  matched: MatchedUsageRow[]
  unmatched: UnmatchedUsageRow[]
  units: Array<{ unitId: string; unitName: string; matchedCount: number }>
}

type MatchedQueryRow = {
  person_id: string
  first_name: string
  last_name: string
  employee_number: string | null
  email: string | null
  organizational_unit_id: string
  organizational_unit_name: string
  building_id: string
  building_name: string
  base_floor_id: string
  base_floor_name: string
  administrative_status: string
  media_id: string
  media_identifier: string | null
  media_status: string
}

async function loadMatchedRows(
  db: Database,
  scope: Scope,
  mediaTypeId: string,
  folios: string[],
): Promise<MatchedQueryRow[]> {
  const lowerFolios = [
    ...new Set(
      folios.map((folio) => folio.trim().toLowerCase()).filter(Boolean),
    ),
  ]
  if (lowerFolios.length === 0) return []
  const result = await db.execute(sql`
    select
      p.id as person_id,
      p.first_name,
      p.last_name,
      p.employee_number,
      p.email,
      p.organizational_unit_id,
      ou.name as organizational_unit_name,
      p.building_id,
      b.name as building_name,
      p.base_floor_id,
      f.name as base_floor_name,
      p.administrative_status,
      m.id as media_id,
      m.identifier as media_identifier,
      m.status as media_status
    from public.access_media m
    join public.media_assignments ma
      on ma.media_id = m.id and ma.ended_at is null
    join public.personnel p on p.id = ma.person_id
    join public.organizational_units ou
      on ou.id = p.organizational_unit_id
    join public.buildings b on b.id = p.building_id
    join public.floors f on f.id = p.base_floor_id
    where m.media_type_id = ${mediaTypeId}
      and ${valueIn(sql`lower(m.identifier)`, lowerFolios)}
      and ${personnelScopeCondition(
        scope,
        sql`p.building_id`,
        sql`p.organizational_unit_id`,
      )}
      and ${mediaScopeCondition(scope, sql`m.id`)}
  `)
  return result.rows as MatchedQueryRow[]
}

function toMatchedRow(
  row: MatchedQueryRow,
  entry: UsageEntry,
  threshold: number,
): MatchedUsageRow {
  return {
    personId: row.person_id,
    firstName: row.first_name,
    lastName: row.last_name,
    employeeNumber: row.employee_number,
    email: row.email,
    organizationalUnitId: row.organizational_unit_id,
    organizationalUnitName: row.organizational_unit_name,
    buildingId: row.building_id,
    buildingName: row.building_name,
    baseFloorId: row.base_floor_id,
    baseFloorName: row.base_floor_name,
    administrativeStatus: row.administrative_status,
    mediaId: row.media_id,
    mediaIdentifier: row.media_identifier,
    mediaStatus: row.media_status,
    count: entry.count,
    daysInactive: entry.daysInactive,
    usageLevel: usageLevel(entry.count, threshold),
  }
}

function compareMatched(left: MatchedUsageRow, right: MatchedUsageRow) {
  return (
    right.count - left.count ||
    left.lastName.localeCompare(right.lastName, 'es') ||
    left.firstName.localeCompare(right.firstName, 'es') ||
    left.personId.localeCompare(right.personId) ||
    left.mediaId.localeCompare(right.mediaId)
  )
}

function buildUnits(matched: MatchedUsageRow[]): MediaUsagePreviewDto['units'] {
  const units = new Map<
    string,
    { unitId: string; unitName: string; matchedCount: number }
  >()
  for (const row of matched) {
    const current = units.get(row.organizationalUnitId)
    if (current) {
      current.matchedCount += 1
    } else {
      units.set(row.organizationalUnitId, {
        unitId: row.organizationalUnitId,
        unitName: row.organizationalUnitName,
        matchedCount: 1,
      })
    }
  }
  return [...units.values()].sort(
    (left, right) =>
      left.unitName.localeCompare(right.unitName, 'es') ||
      left.unitId.localeCompare(right.unitId),
  )
}

function partitionEntries(
  entries: UsageEntry[],
  rows: MatchedQueryRow[],
  threshold: number,
): { matched: MatchedUsageRow[]; unmatched: UnmatchedUsageRow[] } {
  const rowByFolio = new Map(
    rows.map((row) => [(row.media_identifier ?? '').toLowerCase(), row]),
  )
  const matched: MatchedUsageRow[] = []
  const unmatched: UnmatchedUsageRow[] = []
  for (const entry of entries) {
    const row = rowByFolio.get(entry.folio.trim().toLowerCase())
    if (row) {
      matched.push(toMatchedRow(row, entry, threshold))
    } else {
      unmatched.push({
        folio: entry.folio,
        count: entry.count,
        daysInactive: entry.daysInactive,
      })
    }
  }
  matched.sort(compareMatched)
  unmatched.sort((left, right) => left.folio.localeCompare(right.folio, 'es'))
  return { matched, unmatched }
}

export async function resolveUsageData(
  db: Database,
  actor: Actor,
  input: UsageInput,
): Promise<MediaUsagePreviewDto> {
  const options = await getMediaUsageOptions(db)
  if (!options.mediaType) {
    throw new AppError(
      422,
      'usage_not_configured',
      'Configura el tipo de medio para el conteo de uso',
    )
  }
  const threshold = input.threshold ?? options.defaultThreshold
  const parsed = await parseUsageWorkbook({
    fileName: input.fileName,
    fileBase64: input.fileBase64,
    creationLimitDate: input.creationLimitDate,
    inactivityLimitDate: input.inactivityLimitDate,
  })
  const scope = await loadScope(db, actor)
  const rows = await loadMatchedRows(
    db,
    scope,
    options.mediaType.id,
    parsed.entries.map((entry) => entry.folio),
  )
  const { matched, unmatched } = partitionEntries(
    parsed.entries,
    rows,
    threshold,
  )
  const summary = usageSummary(
    matched.map((row) => ({
      folio: row.mediaIdentifier ?? '',
      count: row.count,
      daysInactive: row.daysInactive,
    })),
    threshold,
  )
  return {
    mediaType: options.mediaType,
    threshold,
    totalRows: parsed.totalRows,
    uniqueFolios: parsed.entries.length,
    matchedCount: matched.length,
    unmatchedCount: unmatched.length,
    totalUses: summary.totalUses,
    averageUses: summary.averageUses,
    lowUseCount: summary.lowUseCount,
    noUseCount: summary.noUseCount,
    duplicates: parsed.duplicates,
    matched,
    unmatched,
    units: buildUnits(matched),
  }
}

export async function previewMediaUsage(deps: {
  db: Database
  actor: Actor
  input: UsageInput
}): Promise<MediaUsagePreviewDto> {
  return resolveUsageData(deps.db, deps.actor, deps.input)
}

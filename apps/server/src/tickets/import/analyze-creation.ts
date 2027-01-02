import type { BuildingDto, FloorDto } from '../../structure/buildings.js'
import type { OrgUnitDto } from '../../structure/organization.js'
import type { ScheduleDto } from '../../structure/schedules.js'
import { buildCreationAccess } from './access.js'
import type { AccessEntry, PersonAccessPayload } from './access-types.js'
import {
  addActiveDuplicates,
  addValidationIssues,
  columnsFor,
  finalizeRow,
  hasErrors,
  issue,
  missingRequiredIssues,
  personName,
  type AnalyzeContext,
  type AnalyzedImportRow,
} from './analyze-shared.js'
import type { ImportIssue, ImportPersonCandidate } from './dto.js'
import { findCreationDuplicateCandidates, resolveByName } from './resolve.js'
import type { ParsedImportRow } from './parser.js'

type CreationCatalog = {
  unit: OrgUnitDto
  building: BuildingDto
  floor: FloorDto
  schedule: ScheduleDto
}

function resolveCatalog<T extends { id: string; name: string }>(
  items: T[],
  raw: string,
  label: string,
  issues: ImportIssue[],
): T | null {
  const result = resolveByName(items, raw, label)
  if (result.error) {
    issues.push(issue('unknown_catalog_value', 'error', result.error))
  }
  return result.item
}

function resolveCreationCatalog(
  ctx: AnalyzeContext,
  fields: Record<string, string>,
  issues: ImportIssue[],
): CreationCatalog | null {
  const unit = resolveCatalog(
    ctx.catalog.units,
    fields.organizationalUnitId ?? '',
    'Unidad organizacional',
    issues,
  )
  const building = resolveCatalog(
    ctx.catalog.buildings,
    fields.buildingId ?? '',
    'Edificio',
    issues,
  )
  const schedule = resolveCatalog(
    ctx.catalog.schedules,
    fields.scheduleId ?? '',
    'Horario',
    issues,
  )
  if (!building) return null
  const floor = resolveCatalog<FloorDto>(
    building.floors,
    fields.baseFloorId ?? '',
    'Piso base',
    issues,
  )
  if (!unit || !schedule || !floor) return null
  return { unit, building, floor, schedule }
}

function text(fields: Record<string, string>, key: string): string {
  return (fields[key] ?? '').trim()
}

function nullableText(
  fields: Record<string, string>,
  key: string,
): string | null {
  const value = text(fields, key)
  return value === '' ? null : value
}

function requestDataFor(
  catalog: CreationCatalog,
  fields: Record<string, string>,
  access?: PersonAccessPayload,
): Record<string, unknown> {
  const email = text(fields, 'email').toLowerCase()
  const data = {
    firstName: text(fields, 'firstName'),
    lastName: text(fields, 'lastName'),
    employeeNumber: nullableText(fields, 'employeeNumber'),
    email: email === '' ? null : email,
    phone: nullableText(fields, 'phone'),
    organizationalUnitId: catalog.unit.id,
    areaTeam: text(fields, 'areaTeam'),
    position: text(fields, 'position'),
    buildingId: catalog.building.id,
    baseFloorId: catalog.floor.id,
    scheduleStartTime: text(fields, 'scheduleStartTime'),
    scheduleEndTime: text(fields, 'scheduleEndTime'),
    scheduleId: catalog.schedule.id,
  }
  return access ? { ...data, access } : data
}

function entriesFor(
  catalog: CreationCatalog,
  fields: Record<string, string>,
  accessEntries: AccessEntry[],
): AccessEntry[] {
  const entries: AccessEntry[] = [
    ...(nullableText(fields, 'phone')
      ? [{ label: 'Teléfono', value: text(fields, 'phone') }]
      : []),
    { label: 'Unidad organizacional', value: catalog.unit.name },
    { label: 'Edificio', value: catalog.building.name },
    { label: 'Piso base', value: catalog.floor.name },
    { label: 'Horario', value: catalog.schedule.name },
    { label: 'Hora de entrada', value: text(fields, 'scheduleStartTime') },
    { label: 'Hora de salida', value: text(fields, 'scheduleEndTime') },
    ...accessEntries,
  ]
  const description = text(fields, 'description')
  if (description) entries.push({ label: 'Observaciones', value: description })
  return entries
}

async function creationCandidates(
  ctx: AnalyzeContext,
  fields: Record<string, string>,
  issues: ImportIssue[],
): Promise<ImportPersonCandidate[]> {
  const result = await findCreationDuplicateCandidates(ctx.db, ctx.actor, {
    firstName: text(fields, 'firstName'),
    lastName: text(fields, 'lastName'),
    employeeNumber: text(fields, 'employeeNumber') || undefined,
    email: text(fields, 'email') || undefined,
  })
  if (result.candidates.length > 0 || result.hasOutOfScope) {
    issues.push(
      issue(
        'duplicate_person',
        'warning',
        'Ya existe una persona con datos similares',
      ),
    )
  }
  return result.candidates
}

function creationFailure(
  row: ParsedImportRow,
  summary: string,
  issues: ImportIssue[],
  entries: AccessEntry[] = [],
): AnalyzedImportRow {
  return finalizeRow({
    sheet: 'creation',
    rowNumber: row.rowNumber,
    summary,
    issues,
    details: { entries },
    input: null,
  })
}

export async function analyzeCreationRow(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
): Promise<AnalyzedImportRow> {
  const issues = missingRequiredIssues(row.fields, columnsFor(ctx, 'creation'))
  const summary = personName(row.fields, 'lastName', 'firstName')
  if (hasErrors(issues)) {
    return creationFailure(row, summary, issues)
  }
  const catalog = resolveCreationCatalog(ctx, row.fields, issues)
  if (!catalog) return creationFailure(row, summary, issues)
  const access = buildCreationAccess({
    catalog: ctx.catalog,
    fields: row.fields,
  })
  for (const error of access.errors) {
    issues.push(issue('invalid_access', 'error', error))
  }
  const entries = entriesFor(catalog, row.fields, access.entries)
  if (hasErrors(issues)) return creationFailure(row, summary, issues, entries)
  const input = {
    type: 'creation' as const,
    requestData: requestDataFor(catalog, row.fields, access.access),
    description: text(row.fields, 'description') || null,
  }
  await addValidationIssues(ctx, input, issues)
  if (hasErrors(issues)) return creationFailure(row, summary, issues, entries)
  const candidates = await creationCandidates(ctx, row.fields, issues)
  const duplicates = await addActiveDuplicates(ctx, input, issues)
  return finalizeRow({
    sheet: 'creation',
    rowNumber: row.rowNumber,
    summary,
    issues,
    candidates,
    details: { entries },
    duplicates,
    input,
  })
}

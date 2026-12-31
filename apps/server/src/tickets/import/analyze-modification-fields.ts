import type { BuildingDto, FloorDto } from '../../structure/buildings.js'
import type { PersonnelDto } from '../../personnel/service.js'
import type { AnalyzeContext } from './analyze-shared.js'
import type { ImportIssue } from './dto.js'
import { resolveByName } from './resolve.js'
import type { ParsedImportRow } from './parser.js'

export type RowChange = { label: string; current: string; next: string }

export type UpdateResult = {
  updateFields: Record<string, unknown>
  changes: RowChange[]
  building: BuildingDto
}

function catalogName<T extends { id: string; name: string }>(
  items: T[],
  id: string | null | undefined,
): string {
  return items.find((item) => item.id === id)?.name ?? id ?? '—'
}

function currentFloorName(buildings: BuildingDto[], id: string): string {
  for (const building of buildings) {
    const floor = building.floors.find((item) => item.id === id)
    if (floor) return floor.name
  }
  return id
}

function applyTextChange(input: {
  field: string
  label: string
  raw: string | undefined
  current: string
  updateFields: Record<string, unknown>
  changes: RowChange[]
  lowercase?: boolean
}): void {
  const raw = (input.raw ?? '').trim()
  if (!raw) return
  const value = input.lowercase ? raw.toLowerCase() : raw
  if (value === input.current.trim()) return
  input.changes.push({
    label: input.label,
    current: input.current.trim() || '—',
    next: value,
  })
  input.updateFields[input.field] = value
}

const TEXT_FIELDS = [
  { field: 'firstName', label: 'Nombre' },
  { field: 'lastName', label: 'Apellido' },
  { field: 'areaTeam', label: 'Área o equipo' },
  { field: 'position', label: 'Puesto o función' },
  { field: 'email', label: 'Correo', lowercase: true },
  { field: 'employeeNumber', label: 'No. empleado' },
] as const

function currentText(person: PersonnelDto, field: string): string {
  if (field === 'email') return person.email ?? ''
  if (field === 'employeeNumber') return person.employeeNumber ?? ''
  if (field === 'firstName') return person.firstName
  if (field === 'lastName') return person.lastName
  if (field === 'areaTeam') return person.areaTeam
  return person.position
}

function applyTextFields(
  person: PersonnelDto,
  fields: Record<string, string>,
  updateFields: Record<string, unknown>,
  changes: RowChange[],
): void {
  for (const item of TEXT_FIELDS) {
    applyTextChange({
      field: item.field,
      label: item.label,
      raw: fields[item.field],
      current: currentText(person, item.field),
      updateFields,
      changes,
      lowercase: 'lowercase' in item ? item.lowercase : undefined,
    })
  }
}

function applyUnitChange(input: {
  ctx: AnalyzeContext
  person: PersonnelDto
  raw: string | undefined
  updateFields: Record<string, unknown>
  changes: RowChange[]
  issues: ImportIssue[]
}): void {
  const { ctx, person, raw, updateFields, changes, issues } = input
  const value = (raw ?? '').trim()
  if (!value) return
  const resolved = resolveByName(
    ctx.catalog.units,
    value,
    'Nueva unidad organizacional',
  )
  if (resolved.error) {
    issues.push({
      code: 'unknown_catalog_value',
      severity: 'error',
      message: resolved.error,
    })
    return
  }
  if (!resolved.item || resolved.item.id === person.organizationalUnitId) return
  changes.push({
    label: 'Unidad organizacional',
    current: catalogName(ctx.catalog.units, person.organizationalUnitId),
    next: resolved.item.name,
  })
  updateFields.organizationalUnitId = resolved.item.id
}

function applyBuildingChange(input: {
  ctx: AnalyzeContext
  person: PersonnelDto
  building: BuildingDto
  updateFields: Record<string, unknown>
  changes: RowChange[]
}): void {
  const { ctx, person, building, updateFields, changes } = input
  if (building.id === person.buildingId) return
  const current = ctx.catalog.buildings.find(
    (item) => item.id === person.buildingId,
  )
  changes.push({
    label: 'Edificio',
    current: current?.name ?? person.buildingId,
    next: building.name,
  })
  updateFields.buildingId = building.id
}

function applyFloorChange(input: {
  ctx: AnalyzeContext
  person: PersonnelDto
  building: BuildingDto
  raw: string | undefined
  updateFields: Record<string, unknown>
  changes: RowChange[]
  issues: ImportIssue[]
}): void {
  const { ctx, person, building, raw, updateFields, changes, issues } = input
  const value = (raw ?? '').trim()
  if (!value) return
  const resolved = resolveByName<FloorDto>(
    building.floors,
    value,
    'Nuevo piso base',
  )
  if (resolved.error) {
    issues.push({
      code: 'unknown_catalog_value',
      severity: 'error',
      message: resolved.error,
    })
    return
  }
  if (!resolved.item || resolved.item.id === person.baseFloorId) return
  changes.push({
    label: 'Piso base',
    current: currentFloorName(ctx.catalog.buildings, person.baseFloorId),
    next: resolved.item.name,
  })
  updateFields.baseFloorId = resolved.item.id
}

function applyScheduleChange(input: {
  ctx: AnalyzeContext
  person: PersonnelDto
  raw: string | undefined
  updateFields: Record<string, unknown>
  changes: RowChange[]
  issues: ImportIssue[]
}): void {
  const { ctx, person, raw, updateFields, changes, issues } = input
  const value = (raw ?? '').trim()
  if (!value) return
  const resolved = resolveByName(ctx.catalog.schedules, value, 'Nuevo horario')
  if (resolved.error) {
    issues.push({
      code: 'unknown_catalog_value',
      severity: 'error',
      message: resolved.error,
    })
    return
  }
  if (!resolved.item || resolved.item.id === person.scheduleId) return
  changes.push({
    label: 'Horario',
    current:
      person.scheduleName ??
      catalogName(ctx.catalog.schedules, person.scheduleId),
    next: resolved.item.name,
  })
  updateFields.scheduleId = resolved.item.id
}

function resolveTargetBuilding(
  ctx: AnalyzeContext,
  person: PersonnelDto,
  fields: Record<string, string>,
  issues: ImportIssue[],
): BuildingDto | null {
  const raw = (fields.buildingId ?? '').trim()
  if (!raw) {
    const current = ctx.catalog.buildings.find(
      (building) => building.id === person.buildingId,
    )
    if (!current) {
      issues.push({
        code: 'unknown_catalog_value',
        severity: 'error',
        message: 'No se encontró el edificio actual de la persona',
      })
    }
    return current ?? null
  }
  const resolved = resolveByName(ctx.catalog.buildings, raw, 'Nuevo edificio')
  if (resolved.error) {
    issues.push({
      code: 'unknown_catalog_value',
      severity: 'error',
      message: resolved.error,
    })
  }
  return resolved.item
}

function applyCatalogChanges(input: {
  ctx: AnalyzeContext
  person: PersonnelDto
  fields: Record<string, string>
  building: BuildingDto
  updateFields: Record<string, unknown>
  changes: RowChange[]
  issues: ImportIssue[]
}): void {
  const { ctx, person, fields, building, updateFields, changes, issues } = input
  applyUnitChange({
    ctx,
    person,
    raw: fields.organizationalUnitId,
    updateFields,
    changes,
    issues,
  })
  applyBuildingChange({ ctx, person, building, updateFields, changes })
  applyFloorChange({
    ctx,
    person,
    building,
    raw: fields.baseFloorId,
    updateFields,
    changes,
    issues,
  })
  applyScheduleChange({
    ctx,
    person,
    raw: fields.scheduleId,
    updateFields,
    changes,
    issues,
  })
  applyTextChange({
    field: 'scheduleStartTime',
    label: 'Hora de entrada',
    raw: fields.scheduleStartTime,
    current: person.scheduleStartTime,
    updateFields,
    changes,
  })
  applyTextChange({
    field: 'scheduleEndTime',
    label: 'Hora de salida',
    raw: fields.scheduleEndTime,
    current: person.scheduleEndTime,
    updateFields,
    changes,
  })
}

export function buildUpdate(
  ctx: AnalyzeContext,
  person: PersonnelDto,
  row: ParsedImportRow,
  issues: ImportIssue[],
): UpdateResult | null {
  const building = resolveTargetBuilding(ctx, person, row.fields, issues)
  if (!building) return null
  const updateFields: Record<string, unknown> = {}
  const changes: RowChange[] = []
  applyTextFields(person, row.fields, updateFields, changes)
  applyCatalogChanges({
    ctx,
    person,
    fields: row.fields,
    building,
    updateFields,
    changes,
    issues,
  })
  return { updateFields, changes, building }
}

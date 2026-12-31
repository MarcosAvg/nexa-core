import type { ImportCatalog } from './catalog.js'

export type ImportSheet =
  | 'creation'
  | 'modification'
  | 'termination'
  | 'block'
  | 'assignment'
  | 'failure_report'
  | 'replacement'

export type ImportColumn = {
  field: string
  label: string
  required?: boolean
}

export const HEADER_ROW = 4
export const DATA_START_ROW = 5
export const IMPORT_MAX_FILE_BYTES = 2 * 1024 * 1024
export const IMPORT_MAX_ROWS = 500
export const IMPORT_ROUTE_BODY_LIMIT = 4 * 1024 * 1024

export const IMPORT_SHEET_LABELS: Record<ImportSheet, string> = {
  creation: 'Altas',
  modification: 'Modificaciones',
  termination: 'Bajas',
  block: 'Bloqueos',
  assignment: 'Asignaciones',
  failure_report: 'Reportes de falla',
  replacement: 'Reposiciones',
}

export const IMPORT_SHEETS: Array<{ key: ImportSheet; label: string }> = [
  { key: 'creation', label: IMPORT_SHEET_LABELS.creation },
  { key: 'modification', label: IMPORT_SHEET_LABELS.modification },
  { key: 'termination', label: IMPORT_SHEET_LABELS.termination },
  { key: 'block', label: IMPORT_SHEET_LABELS.block },
  { key: 'assignment', label: IMPORT_SHEET_LABELS.assignment },
  { key: 'failure_report', label: IMPORT_SHEET_LABELS.failure_report },
  { key: 'replacement', label: IMPORT_SHEET_LABELS.replacement },
]

export const IMPORT_ACTION_VALUES = ['Reemplazar', 'Agregar', 'Quitar']
export const IMPORT_MEDIA_ACTION_VALUES = ['Devolver', 'Retirar']

function lookupColumns(): ImportColumn[] {
  return [
    { field: 'lookupLastName', label: 'Apellidos', required: true },
    { field: 'lookupFirstName', label: 'Nombres', required: true },
    { field: 'lookupEmployeeNumber', label: 'No. empleado' },
    { field: 'lookupEmail', label: 'Correo' },
  ]
}

function mediaFloorColumns(
  catalog: ImportCatalog,
  withAction: boolean,
): ImportColumn[] {
  const columns: ImportColumn[] = []
  for (const mediaType of catalog.mediaTypes) {
    if (!mediaType.hasFloors) continue
    if (withAction) {
      columns.push({
        field: `mediaAction:${mediaType.id}`,
        label: `Acción ${mediaType.name}`,
      })
    }
    columns.push({
      field: `floorAccess:${mediaType.id}`,
      label: `Pisos ${mediaType.name}`,
    })
  }
  return columns
}

function creationColumns(catalog: ImportCatalog): ImportColumn[] {
  return [
    { field: 'lastName', label: 'Apellidos', required: true },
    { field: 'firstName', label: 'Nombres', required: true },
    { field: 'employeeNumber', label: 'No. empleado' },
    { field: 'email', label: 'Correo' },
    {
      field: 'organizationalUnitId',
      label: 'Unidad organizacional',
      required: true,
    },
    { field: 'buildingId', label: 'Edificio', required: true },
    { field: 'baseFloorId', label: 'Piso base', required: true },
    { field: 'areaTeam', label: 'Área o equipo', required: true },
    { field: 'position', label: 'Puesto o función', required: true },
    { field: 'scheduleId', label: 'Horario', required: true },
    { field: 'scheduleStartTime', label: 'Hora de entrada', required: true },
    { field: 'scheduleEndTime', label: 'Hora de salida', required: true },
    ...mediaFloorColumns(catalog, false),
    { field: 'specialAccesses', label: 'Accesos especiales' },
    { field: 'description', label: 'Observaciones' },
  ]
}

function modificationColumns(catalog: ImportCatalog): ImportColumn[] {
  return [
    ...lookupColumns(),
    { field: 'firstName', label: 'Nuevo nombre' },
    { field: 'lastName', label: 'Nuevo apellido' },
    { field: 'organizationalUnitId', label: 'Nueva unidad organizacional' },
    { field: 'buildingId', label: 'Nuevo edificio' },
    { field: 'baseFloorId', label: 'Nuevo piso base' },
    { field: 'areaTeam', label: 'Nueva área o equipo' },
    { field: 'position', label: 'Nuevo puesto o función' },
    { field: 'scheduleId', label: 'Nuevo horario' },
    { field: 'scheduleStartTime', label: 'Nueva hora de entrada' },
    { field: 'scheduleEndTime', label: 'Nueva hora de salida' },
    { field: 'email', label: 'Nuevo correo' },
    { field: 'employeeNumber', label: 'Nuevo no. empleado' },
    ...mediaFloorColumns(catalog, true),
    { field: 'specialAction', label: 'Acción accesos especiales' },
    { field: 'specialAccesses', label: 'Accesos especiales' },
    { field: 'description', label: 'Observaciones' },
  ]
}

function simpleColumns(sheet: ImportSheet): ImportColumn[] {
  if (sheet === 'termination') {
    return [
      ...lookupColumns(),
      { field: 'mediaAction', label: 'Destino de medios', required: true },
      { field: 'description', label: 'Motivo' },
    ]
  }
  if (sheet === 'block') {
    return [...lookupColumns(), { field: 'description', label: 'Motivo' }]
  }
  if (sheet === 'assignment') {
    return [
      ...lookupColumns(),
      { field: 'mediaTypeId', label: 'Tipo de medio', required: true },
      { field: 'description', label: 'Motivo' },
    ]
  }
  return []
}

function failureColumns(): ImportColumn[] {
  return [
    { field: 'mediaTypeId', label: 'Tipo de medio', required: true },
    { field: 'mediaIdentifier', label: 'Folio', required: true },
    {
      field: 'failureDescription',
      label: 'Descripción del problema',
      required: true,
    },
    { field: 'failureLocation', label: 'Ubicación' },
    { field: 'failureSince', label: 'Desde cuándo' },
    { field: 'failureUrgency', label: 'Urgencia' },
  ]
}

function replacementColumns(): ImportColumn[] {
  return [
    ...lookupColumns(),
    { field: 'mediaTypeId', label: 'Tipo de medio', required: true },
    {
      field: 'oldMediaIdentifier',
      label: 'Folio medio anterior',
      required: true,
    },
    {
      field: 'replacementMediaIdentifier',
      label: 'Folio medio de reemplazo',
      required: true,
    },
    {
      field: 'oldMediaAction',
      label: 'Destino del medio anterior',
      required: true,
    },
    { field: 'description', label: 'Motivo' },
  ]
}

export function buildSheetColumns(
  sheet: ImportSheet,
  catalog: ImportCatalog,
): ImportColumn[] {
  if (sheet === 'creation') return creationColumns(catalog)
  if (sheet === 'modification') return modificationColumns(catalog)
  if (sheet === 'failure_report') return failureColumns()
  if (sheet === 'replacement') return replacementColumns()
  return simpleColumns(sheet)
}

export function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*\*\s*$/, '')
    .trim()
}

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
  recommended?: boolean
  group?: string
  width?: number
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

function requiredCol(
  field: string,
  label: string,
  group: string,
  width: number,
): ImportColumn {
  return { field, label, group, width, required: true }
}

function recommendedCol(
  field: string,
  label: string,
  group: string,
  width: number,
): ImportColumn {
  return { field, label, group, width, recommended: true }
}

function optionalCol(
  field: string,
  label: string,
  group: string,
  width: number,
): ImportColumn {
  return { field, label, group, width }
}

function lookupColumns(): ImportColumn[] {
  return [
    requiredCol('lookupLastName', 'Apellidos', 'Identificación', 22),
    requiredCol('lookupFirstName', 'Nombres', 'Identificación', 22),
    recommendedCol(
      'lookupEmployeeNumber',
      'No. empleado',
      'Identificación',
      16,
    ),
    recommendedCol('lookupEmail', 'Correo', 'Identificación', 30),
  ]
}

function visibleBuildingIds(catalog: ImportCatalog): Set<string> {
  return new Set(catalog.buildings.map((building) => building.id))
}

function hasSpecialAccesses(catalog: ImportCatalog): boolean {
  return catalog.buildings.some(
    (building) => building.specialAccesses.length > 0,
  )
}

function mediaFloorColumns(
  catalog: ImportCatalog,
  withAction: boolean,
): ImportColumn[] {
  const columns: ImportColumn[] = []
  const visibleBuildings = visibleBuildingIds(catalog)
  for (const mediaType of catalog.mediaTypes) {
    if (!mediaType.hasFloors) continue
    if (!mediaType.buildingIds.some((id) => visibleBuildings.has(id))) continue
    const group = `Accesos ${mediaType.name}`
    if (withAction) {
      columns.push(
        optionalCol(
          `mediaAction:${mediaType.id}`,
          `Acción ${mediaType.name}`,
          group,
          16,
        ),
      )
    }
    columns.push(
      optionalCol(
        `floorAccess:${mediaType.id}`,
        `Pisos ${mediaType.name}`,
        group,
        28,
      ),
    )
  }
  return columns
}

function creationColumns(catalog: ImportCatalog): ImportColumn[] {
  return [
    requiredCol('lastName', 'Apellidos', 'Identificación', 22),
    requiredCol('firstName', 'Nombres', 'Identificación', 22),
    recommendedCol('employeeNumber', 'No. empleado', 'Identificación', 16),
    recommendedCol('email', 'Correo', 'Identificación', 30),
    requiredCol(
      'organizationalUnitId',
      'Unidad organizacional',
      'Ubicación',
      28,
    ),
    requiredCol('buildingId', 'Edificio', 'Ubicación', 22),
    requiredCol('baseFloorId', 'Piso base', 'Ubicación', 14),
    requiredCol('areaTeam', 'Área o equipo', 'Puesto', 24),
    requiredCol('position', 'Puesto o función', 'Puesto', 24),
    ...mediaFloorColumns(catalog, false),
    ...(hasSpecialAccesses(catalog)
      ? [
          recommendedCol(
            'specialAccesses',
            'Accesos especiales',
            'Accesos especiales',
            28,
          ),
        ]
      : []),
    requiredCol('scheduleId', 'Horario', 'Jornada', 22),
    requiredCol('scheduleStartTime', 'Hora de entrada', 'Jornada', 13),
    requiredCol('scheduleEndTime', 'Hora de salida', 'Jornada', 13),
    optionalCol('description', 'Observaciones', 'Notas', 40),
  ]
}

function modificationColumns(catalog: ImportCatalog): ImportColumn[] {
  return [
    ...lookupColumns(),
    optionalCol('firstName', 'Nuevo nombre', 'Datos personales', 20),
    optionalCol('lastName', 'Nuevo apellido', 'Datos personales', 20),
    optionalCol('email', 'Nuevo correo', 'Datos personales', 30),
    optionalCol('employeeNumber', 'Nuevo no. empleado', 'Datos personales', 16),
    optionalCol(
      'organizationalUnitId',
      'Nueva unidad organizacional',
      'Ubicación',
      28,
    ),
    optionalCol('buildingId', 'Nuevo edificio', 'Ubicación', 22),
    optionalCol('baseFloorId', 'Nuevo piso base', 'Ubicación', 14),
    optionalCol('areaTeam', 'Nueva área o equipo', 'Puesto', 24),
    optionalCol('position', 'Nuevo puesto o función', 'Puesto', 24),
    optionalCol('scheduleId', 'Nuevo horario', 'Jornada', 22),
    optionalCol('scheduleStartTime', 'Nueva hora de entrada', 'Jornada', 13),
    optionalCol('scheduleEndTime', 'Nueva hora de salida', 'Jornada', 13),
    ...mediaFloorColumns(catalog, true),
    ...(hasSpecialAccesses(catalog)
      ? [
          optionalCol(
            'specialAction',
            'Acción accesos especiales',
            'Accesos especiales',
            16,
          ),
          optionalCol(
            'specialAccesses',
            'Accesos especiales',
            'Accesos especiales',
            28,
          ),
        ]
      : []),
    optionalCol('description', 'Observaciones', 'Notas', 40),
  ]
}

function simpleColumns(sheet: ImportSheet): ImportColumn[] {
  if (sheet === 'termination') {
    return [
      ...lookupColumns(),
      requiredCol('mediaAction', 'Destino de medios', 'Acción', 20),
      optionalCol('description', 'Observaciones', 'Notas', 40),
    ]
  }
  if (sheet === 'block') {
    return [
      ...lookupColumns(),
      optionalCol('description', 'Observaciones', 'Notas', 40),
    ]
  }
  return [
    ...lookupColumns(),
    requiredCol('mediaTypeId', 'Tipo de medio', 'Medio solicitado', 24),
    optionalCol('description', 'Observaciones', 'Notas', 40),
  ]
}

function failureColumns(): ImportColumn[] {
  return [
    requiredCol('mediaTypeId', 'Tipo de medio', 'Medio', 24),
    requiredCol('mediaIdentifier', 'Folio', 'Medio', 18),
    requiredCol('failureDescription', 'Descripción del problema', 'Falla', 40),
  ]
}

function replacementColumns(): ImportColumn[] {
  return [
    ...lookupColumns(),
    requiredCol('mediaTypeId', 'Tipo de medio', 'Medio', 24),
    requiredCol('oldMediaIdentifier', 'Folio medio anterior', 'Medio', 18),
    requiredCol(
      'replacementMediaIdentifier',
      'Folio medio de reemplazo',
      'Medio',
      20,
    ),
    requiredCol('oldMediaAction', 'Destino del medio anterior', 'Medio', 20),
    optionalCol('description', 'Observaciones', 'Notas', 40),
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

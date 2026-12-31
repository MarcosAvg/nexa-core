import type ExcelJS from 'exceljs'

import type { ImportCatalog } from './catalog.js'
import { TEMPLATE_COLORS } from './template-style.js'
import { colLetter } from './template-style.js'

export type CatalogLists = {
  units: string[]
  buildings: string[]
  floors: string[]
  specialAccesses: string[]
  schedules: string[]
  mediaTypes: string[]
  assignableMediaTypes: string[]
  actions: string[]
  destinations: string[]
}

export type CatalogRanges = Record<keyof CatalogLists, string | null>

const CATALOG_COLUMNS: Array<{
  key: keyof CatalogLists
  label: string
  width: number
}> = [
  { key: 'units', label: 'Unidades organizacionales', width: 28 },
  { key: 'buildings', label: 'Edificios', width: 24 },
  { key: 'floors', label: 'Pisos', width: 20 },
  { key: 'specialAccesses', label: 'Accesos especiales', width: 24 },
  { key: 'schedules', label: 'Horarios', width: 22 },
  { key: 'mediaTypes', label: 'Tipos de medio', width: 24 },
  {
    key: 'assignableMediaTypes',
    label: 'Tipos de medio asignables',
    width: 24,
  },
  { key: 'actions', label: 'Acciones', width: 18 },
  { key: 'destinations', label: 'Destinos', width: 18 },
]

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) =>
    a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' }),
  )
}

export function buildCatalogLists(catalog: ImportCatalog): CatalogLists {
  return {
    units: catalog.units.map((unit) => unit.name),
    buildings: catalog.buildings.map((building) => building.name),
    floors: uniqueSorted(
      catalog.buildings.flatMap((building) =>
        building.floors.map((floor) => floor.name),
      ),
    ),
    specialAccesses: uniqueSorted(
      catalog.buildings.flatMap((building) =>
        building.specialAccesses.map((special) => special.name),
      ),
    ),
    schedules: catalog.schedules.map((schedule) => schedule.name),
    mediaTypes: catalog.mediaTypes.map((type) => type.name),
    assignableMediaTypes: catalog.mediaTypes
      .filter((type) => type.hasFloors)
      .map((type) => type.name),
    actions: ['Reemplazar', 'Agregar', 'Quitar'],
    destinations: ['Devolver', 'Retirar'],
  }
}

export function catalogRanges(lists: CatalogLists): CatalogRanges {
  const ranges = {} as CatalogRanges
  CATALOG_COLUMNS.forEach((column, index) => {
    const values = lists[column.key]
    const letter = colLetter(index + 1)
    ranges[column.key] =
      values.length > 0
        ? `Catálogos!$${letter}$2:$${letter}$${values.length + 1}`
        : null
  })
  return ranges
}

export function addCatalogSheet(
  workbook: ExcelJS.Workbook,
  lists: CatalogLists,
): void {
  const sheet = workbook.addWorksheet('Catálogos')
  sheet.state = 'hidden'
  CATALOG_COLUMNS.forEach((column, index) => {
    const cell = sheet.getCell(1, index + 1)
    cell.value = column.label
    cell.font = {
      name: 'Aptos',
      size: 9,
      bold: true,
      color: { argb: TEMPLATE_COLORS.mutedForeground },
    }
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: TEMPLATE_COLORS.muted },
    }
    sheet.getColumn(index + 1).width = column.width
    lists[column.key].forEach((value, valueIndex) => {
      sheet.getCell(valueIndex + 2, index + 1).value = value
    })
  })
}

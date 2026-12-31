import type ExcelJS from 'exceljs'

import type { ImportCatalog } from './catalog.js'
import { TEMPLATE_COLORS } from './template-style.js'
import { colLetter } from './template-style.js'

type CatalogKey =
  | 'units'
  | 'buildings'
  | 'floors'
  | 'schedules'
  | 'mediaTypes'
  | 'assignableMediaTypes'
  | 'actions'
  | 'reasons'

export type CatalogLists = Record<CatalogKey, string[]> & {
  accessLists: Array<{ label: string; values: string[] }>
}

export type CatalogRanges = Record<CatalogKey, string | null>

const CATALOG_COLUMNS: Array<{
  key: CatalogKey
  label: string
  width: number
}> = [
  { key: 'units', label: 'Unidades organizacionales', width: 28 },
  { key: 'buildings', label: 'Edificios', width: 24 },
  { key: 'floors', label: 'Pisos', width: 20 },
  { key: 'schedules', label: 'Horarios', width: 22 },
  { key: 'mediaTypes', label: 'Tipos de medio', width: 24 },
  {
    key: 'assignableMediaTypes',
    label: 'Tipos de medio asignables',
    width: 24,
  },
  { key: 'actions', label: 'Acciones', width: 18 },
  { key: 'reasons', label: 'Motivos', width: 16 },
]

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) =>
    a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' }),
  )
}

function accessLists(catalog: ImportCatalog) {
  return catalog.mediaTypes.flatMap((type) =>
    catalog.buildings.flatMap((building) => {
      const lists: Array<{ label: string; values: string[] }> = []
      const floors = uniqueSorted(
        building.floors
          .filter((floor) => type.floorIds.includes(floor.id))
          .map((floor) => floor.name),
      )
      if (floors.length > 0) {
        lists.push({
          label: `Pisos ${type.name} · ${building.name}`,
          values: floors,
        })
      }
      const specials = uniqueSorted(
        building.specialAccesses
          .filter((special) => type.specialAccessIds.includes(special.id))
          .map((special) => special.name),
      )
      if (specials.length > 0) {
        lists.push({
          label: `Accesos especiales ${type.name} · ${building.name}`,
          values: specials,
        })
      }
      return lists
    }),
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
    schedules: catalog.schedules.map((schedule) => schedule.name),
    mediaTypes: catalog.mediaTypes.map((type) => type.name),
    assignableMediaTypes: catalog.mediaTypes
      .filter(
        (type) => type.floorIds.length > 0 || type.specialAccessIds.length > 0,
      )
      .map((type) => type.name),
    actions: ['Reemplazar', 'Agregar', 'Quitar'],
    reasons: ['Daño', 'Pérdida'],
    accessLists: accessLists(catalog),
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
  const columns = [
    ...CATALOG_COLUMNS.map((column) => ({
      label: column.label,
      width: column.width,
      values: lists[column.key],
    })),
    ...lists.accessLists.map((list) => ({
      label: list.label,
      width: 28,
      values: list.values,
    })),
  ]
  columns.forEach((column, index) => {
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
    column.values.forEach((value, valueIndex) => {
      sheet.getCell(valueIndex + 2, index + 1).value = value
    })
  })
}

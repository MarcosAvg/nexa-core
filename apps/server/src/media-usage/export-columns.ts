import type { ExportColumn } from '../exports/layout.js'
import type { ExportTone } from '../exports/style.js'
import type {
  MatchedUsageRow,
  MediaUsagePreviewDto,
  UnmatchedUsageRow,
} from './service.js'
import type { UsageInput } from './schemas.js'
import { usageSummary } from './usage-rules.js'

export type SummaryRow = {
  indicator: string
  value: string | number
}

const ADMIN_STATUS_LABELS: Record<string, string> = {
  active: 'Activo',
  blocked: 'Bloqueado',
  terminated: 'Baja',
}

const MEDIA_STATUS_LABELS: Record<string, string> = {
  available: 'Disponible',
  assigned: 'Asignado',
  delivered: 'Entregado',
  blocked: 'Bloqueado',
  retired: 'Baja',
}

const USAGE_LEVEL_LABELS: Record<string, string> = {
  sin_uso: 'Sin uso',
  bajo: 'Bajo',
  moderado: 'Moderado',
  alto: 'Alto',
}

function adminStatusTone(status: string): ExportTone | undefined {
  if (status === 'active') return 'success'
  if (status === 'blocked') return 'warning'
  if (status === 'terminated') return 'danger'
  return undefined
}

function mediaStatusTone(status: string): ExportTone | undefined {
  if (status === 'available') return 'info'
  if (status === 'assigned') return 'violet'
  if (status === 'delivered') return 'success'
  if (status === 'blocked') return 'warning'
  if (status === 'retired') return 'danger'
  return undefined
}

function usageLevelTone(level: string): ExportTone | undefined {
  if (level === 'sin_uso') return 'danger'
  if (level === 'bajo') return 'warning'
  if (level === 'moderado') return 'info'
  if (level === 'alto') return 'success'
  return undefined
}

function personColumns(): ExportColumn<MatchedUsageRow>[] {
  return [
    { group: 'Persona', header: 'Apellidos', value: (row) => row.lastName },
    { group: 'Persona', header: 'Nombres', value: (row) => row.firstName },
    {
      group: 'Persona',
      header: 'No. empleado',
      value: (row) => row.employeeNumber ?? '—',
      align: 'center',
    },
    {
      group: 'Persona',
      header: 'Correo',
      value: (row) => row.email ?? '—',
      width: 26,
    },
  ]
}

function assignmentColumns(): ExportColumn<MatchedUsageRow>[] {
  return [
    {
      group: 'Adscripción',
      header: 'Unidad organizacional',
      value: (row) => row.organizationalUnitName,
      width: 28,
    },
    {
      group: 'Adscripción',
      header: 'Edificio',
      value: (row) => row.buildingName,
      width: 22,
    },
    {
      group: 'Adscripción',
      header: 'Piso base',
      value: (row) => row.baseFloorName,
      width: 20,
    },
    {
      group: 'Adscripción',
      header: 'Estado administrativo',
      value: (row) =>
        ADMIN_STATUS_LABELS[row.administrativeStatus] ??
        row.administrativeStatus,
      align: 'center',
      tone: (row) => adminStatusTone(row.administrativeStatus),
    },
  ]
}

function mediaColumns(): ExportColumn<MatchedUsageRow>[] {
  return [
    {
      group: 'Medio',
      header: 'Folio',
      value: (row) => row.mediaIdentifier ?? '—',
      align: 'center',
    },
    {
      group: 'Medio',
      header: 'Estado del medio',
      value: (row) => MEDIA_STATUS_LABELS[row.mediaStatus] ?? row.mediaStatus,
      align: 'center',
      tone: (row) => mediaStatusTone(row.mediaStatus),
    },
  ]
}

function usageColumns(): ExportColumn<MatchedUsageRow>[] {
  return [
    {
      group: 'Uso',
      header: 'Conteo',
      value: (row) => row.count,
      align: 'center',
    },
    {
      group: 'Uso',
      header: 'Días de inactividad',
      value: (row) => row.daysInactive ?? '—',
      align: 'center',
    },
    {
      group: 'Uso',
      header: 'Nivel de uso',
      value: (row) => USAGE_LEVEL_LABELS[row.usageLevel] ?? row.usageLevel,
      align: 'center',
      tone: (row) => usageLevelTone(row.usageLevel),
    },
  ]
}

export function directoryColumns(): ExportColumn<MatchedUsageRow>[] {
  return [
    ...personColumns(),
    ...assignmentColumns(),
    ...mediaColumns(),
    ...usageColumns(),
  ]
}

export function summaryColumns(): ExportColumn<SummaryRow>[] {
  return [
    {
      group: 'Resumen',
      header: 'Indicador',
      value: (row) => row.indicator,
      width: 32,
    },
    {
      group: 'Resumen',
      header: 'Valor',
      value: (row) => row.value,
      width: 32,
    },
  ]
}

export function unmatchedColumns(): ExportColumn<UnmatchedUsageRow>[] {
  return [
    {
      group: 'No encontrados',
      header: 'Folio',
      value: (row) => row.folio,
      align: 'center',
    },
    {
      group: 'No encontrados',
      header: 'Conteo',
      value: (row) => row.count,
      align: 'center',
    },
    {
      group: 'No encontrados',
      header: 'Días de inactividad',
      value: (row) => row.daysInactive ?? '—',
      align: 'center',
    },
  ]
}

function groupCounts<T>(
  rows: T[],
  idOf: (row: T) => string,
  nameOf: (row: T) => string,
  prefix: string,
): SummaryRow[] {
  const groups = new Map<string, { id: string; name: string; count: number }>()
  for (const row of rows) {
    const id = idOf(row)
    const current = groups.get(id)
    if (current) {
      current.count += 1
    } else {
      groups.set(id, { id, name: nameOf(row), count: 1 })
    }
  }
  return [...groups.values()]
    .sort(
      (left, right) =>
        left.name.localeCompare(right.name, 'es') ||
        left.id.localeCompare(right.id),
    )
    .map((group) => ({
      indicator: `${prefix}: ${group.name}`,
      value: group.count,
    }))
}

export function buildSummaryRows(params: {
  data: MediaUsagePreviewDto
  input: UsageInput
  matched: MatchedUsageRow[]
  threshold: number
}): SummaryRow[] {
  const { data, input, matched, threshold } = params
  const summary = usageSummary(
    matched.map((row) => ({
      folio: row.mediaIdentifier ?? '',
      count: row.count,
      daysInactive: row.daysInactive,
    })),
    threshold,
  )
  const averageUses = Math.round(summary.averageUses * 100) / 100
  return [
    { indicator: 'Archivo', value: input.fileName },
    { indicator: 'Tipo de medio', value: data.mediaType.name },
    { indicator: 'Umbral', value: threshold },
    { indicator: 'Total de filas', value: data.totalRows },
    { indicator: 'Folios únicos', value: data.uniqueFolios },
    { indicator: 'Encontrados', value: matched.length },
    { indicator: 'No encontrados', value: data.unmatched.length },
    { indicator: 'Usos totales', value: summary.totalUses },
    { indicator: 'Promedio de usos', value: averageUses },
    { indicator: 'Bajo uso', value: summary.lowUseCount },
    { indicator: 'Sin uso', value: summary.noUseCount },
    ...groupCounts(
      matched,
      (row) => row.organizationalUnitId,
      (row) => row.organizationalUnitName,
      'Unidad',
    ),
    ...groupCounts(
      matched,
      (row) => row.buildingId,
      (row) => row.buildingName,
      'Edificio',
    ),
  ]
}

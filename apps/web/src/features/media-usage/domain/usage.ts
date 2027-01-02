import type { StatusTone } from '@/lib/status-tone'
import type { MatchedUsageRow, MediaUsagePreview, UsageLevel } from '../schemas'

export const usageLevelLabels: Record<UsageLevel, string> = {
  sin_uso: 'Sin uso',
  bajo: 'Bajo',
  moderado: 'Moderado',
  alto: 'Alto',
}

export const usageLevelTone: Record<UsageLevel, StatusTone> = {
  sin_uso: 'destructive',
  bajo: 'warning',
  moderado: 'info',
  alto: 'success',
}

export function formatUsageAverage(value: number): string {
  return new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 }).format(
    value,
  )
}

export function usageUnitOptions(
  preview: MediaUsagePreview,
): Array<{ value: string; label: string }> {
  return [
    { value: '', label: 'Todas' },
    ...preview.units.map((unit) => ({
      value: unit.unitId,
      label: `${unit.unitName} (${unit.matchedCount})`,
    })),
  ]
}

export function filteredMatchedRows(
  preview: MediaUsagePreview,
  unitId: string,
): MatchedUsageRow[] {
  if (!unitId) return preview.matched
  return preview.matched.filter((row) => row.organizationalUnitId === unitId)
}

export type UsageRawEntry = {
  rowNumber: number
  folio: string
  count: number
  modifiedAt: Date | null
  lastUsedAt: Date | null
  daysInactive: number | null
}

export type UsageEntry = {
  folio: string
  count: number
  daysInactive: number | null
}

export type UsageDuplicate = {
  folio: string
  occurrences: number
  totalCount: number
  rows: Array<{ count: number; daysInactive: number | null }>
}

export type UsageLevel = 'sin_uso' | 'bajo' | 'moderado' | 'alto'

export type UsageSummary = {
  totalUses: number
  averageUses: number
  lowUseCount: number
  noUseCount: number
}

type FolioAccumulator = {
  folio: string
  count: number
  daysInactive: number | null
  rows: Array<{ count: number; daysInactive: number | null }>
}

function minDaysInactive(
  current: number | null,
  next: number | null,
): number | null {
  if (next === null) return current
  if (current === null) return next
  return Math.min(current, next)
}

export function aggregateUsageEntries(rawEntries: UsageRawEntry[]): {
  entries: UsageEntry[]
  duplicates: UsageDuplicate[]
} {
  const byFolio = new Map<string, FolioAccumulator>()
  for (const raw of rawEntries) {
    const folio = raw.folio.trim()
    if (!folio) continue
    const key = folio.toLowerCase()
    const row = { count: raw.count, daysInactive: raw.daysInactive }
    const current = byFolio.get(key)
    if (current) {
      current.count += raw.count
      current.daysInactive = minDaysInactive(
        current.daysInactive,
        raw.daysInactive,
      )
      current.rows.push(row)
    } else {
      byFolio.set(key, {
        folio,
        count: raw.count,
        daysInactive: raw.daysInactive,
        rows: [row],
      })
    }
  }
  const entries: UsageEntry[] = []
  const duplicates: UsageDuplicate[] = []
  for (const item of byFolio.values()) {
    entries.push({
      folio: item.folio,
      count: item.count,
      daysInactive: item.daysInactive,
    })
    if (item.rows.length > 1) {
      duplicates.push({
        folio: item.folio,
        occurrences: item.rows.length,
        totalCount: item.count,
        rows: item.rows,
      })
    }
  }
  duplicates.sort((a, b) => b.occurrences - a.occurrences)
  return { entries, duplicates }
}

export function usageLevel(count: number, threshold: number): UsageLevel {
  if (count === 0) return 'sin_uso'
  if (count < threshold) return 'bajo'
  if (count < 50) return 'moderado'
  return 'alto'
}

export function usageSummary(
  entries: UsageEntry[],
  threshold: number,
): UsageSummary {
  let totalUses = 0
  let lowUseCount = 0
  let noUseCount = 0
  for (const entry of entries) {
    totalUses += entry.count
    const level = usageLevel(entry.count, threshold)
    if (level === 'bajo') lowUseCount += 1
    if (level === 'sin_uso') noUseCount += 1
  }
  return {
    totalUses,
    averageUses: entries.length === 0 ? 0 : totalUses / entries.length,
    lowUseCount,
    noUseCount,
  }
}

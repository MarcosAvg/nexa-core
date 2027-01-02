import { describe, expect, it } from 'vitest'

import type { UsageRawEntry } from '../../src/media-usage/parser.js'
import {
  aggregateUsageEntries,
  usageLevel,
  usageSummary,
} from '../../src/media-usage/usage-rules.js'

function raw(
  folio: string,
  count: number,
  daysInactive: number | null = null,
): UsageRawEntry {
  return {
    rowNumber: 1,
    folio,
    count,
    modifiedAt: null,
    lastUsedAt: null,
    daysInactive,
  }
}

describe('usageLevel', () => {
  it('clasifica conteos con umbral y cortes fijos', () => {
    expect(usageLevel(0, 10)).toBe('sin_uso')
    expect(usageLevel(9, 10)).toBe('bajo')
    expect(usageLevel(10, 10)).toBe('moderado')
    expect(usageLevel(49, 10)).toBe('moderado')
    expect(usageLevel(50, 10)).toBe('alto')
  })

  it('no marca como bajo un conteo cero con umbral cero', () => {
    expect(usageLevel(0, 0)).toBe('sin_uso')
    expect(usageLevel(1, 0)).toBe('moderado')
    expect(usageLevel(50, 0)).toBe('alto')
  })
})

describe('aggregateUsageEntries', () => {
  it('agrupa por folio con trim, sin distinguir mayúsculas y toma la menor inactividad', () => {
    const result = aggregateUsageEntries([
      raw('00123', 2, 10),
      raw('00123', 3, 5),
      raw('ABC', 1, null),
      raw('abc', 4, 7),
      raw(' 00123 ', 0, null),
    ])
    expect(result.entries).toEqual([
      { folio: '00123', count: 5, daysInactive: 5 },
      { folio: 'ABC', count: 5, daysInactive: 7 },
    ])
    expect(result.duplicates).toEqual([
      {
        folio: '00123',
        occurrences: 3,
        totalCount: 5,
        rows: [
          { count: 2, daysInactive: 10 },
          { count: 3, daysInactive: 5 },
          { count: 0, daysInactive: null },
        ],
      },
      {
        folio: 'ABC',
        occurrences: 2,
        totalCount: 5,
        rows: [
          { count: 1, daysInactive: null },
          { count: 4, daysInactive: 7 },
        ],
      },
    ])
  })

  it('ordena duplicados por ocurrencias descendentes', () => {
    const result = aggregateUsageEntries([
      raw('A', 1),
      raw('B', 1),
      raw('B', 1),
      raw('C', 1),
      raw('C', 1),
      raw('C', 1),
    ])
    expect(result.duplicates.map((item) => item.folio)).toEqual(['C', 'B'])
    expect(result.duplicates.map((item) => item.occurrences)).toEqual([3, 2])
  })
})

describe('aggregateUsageEntries con variantes de mayúsculas', () => {
  it('suma variantes de mayúsculas como un solo folio y reporta duplicado', () => {
    const result = aggregateUsageEntries([
      raw('use-001', 2, 4),
      raw('USE-001', 3, 2),
    ])
    expect(result.entries).toEqual([
      { folio: 'use-001', count: 5, daysInactive: 2 },
    ])
    expect(result.duplicates).toEqual([
      {
        folio: 'use-001',
        occurrences: 2,
        totalCount: 5,
        rows: [
          { count: 2, daysInactive: 4 },
          { count: 3, daysInactive: 2 },
        ],
      },
    ])
  })
})

describe('usageSummary', () => {
  it('calcula totales, promedio y conteos por nivel', () => {
    const entries = [
      { folio: 'a', count: 0, daysInactive: null },
      { folio: 'b', count: 5, daysInactive: null },
      { folio: 'c', count: 15, daysInactive: null },
      { folio: 'd', count: 50, daysInactive: null },
    ]
    expect(usageSummary(entries, 10)).toEqual({
      totalUses: 70,
      averageUses: 17.5,
      lowUseCount: 1,
      noUseCount: 1,
    })
  })

  it('devuelve ceros sin entradas', () => {
    expect(usageSummary([], 10)).toEqual({
      totalUses: 0,
      averageUses: 0,
      lowUseCount: 0,
      noUseCount: 0,
    })
  })
})

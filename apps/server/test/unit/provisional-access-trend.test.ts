import { describe, expect, it } from 'vitest'

import { aggregateEntries } from '../../src/provisional-access/aggregate.js'
import { entry } from './provisional-access-test-data.js'

describe('aggregateEntries groups', () => {
  it('groups trend dates in the configured timezone', () => {
    const metrics = aggregateEntries(
      [
        entry({ id: '1', recordedAt: '2026-12-02T03:00:00.000Z' }),
        entry({
          id: '2',
          personId: 'p2',
          recordedAt: '2026-12-02T04:00:00.000Z',
        }),
        entry({
          id: '3',
          personId: 'p2',
          recordedAt: '2026-12-03T04:00:00.000Z',
        }),
      ],
      'America/Mexico_City',
    )
    expect(metrics.trend).toEqual([
      { date: '2026-12-01', count: 2 },
      { date: '2026-12-02', count: 1 },
    ])
  })

  it('sorts people by count with reason breakdown', () => {
    const metrics = aggregateEntries(
      [
        entry({ id: '1' }),
        entry({ id: '2', personId: 'p2', personName: 'Luis Soto' }),
        entry({ id: '3', personId: 'p2', personName: 'Luis Soto' }),
      ],
      'America/Mexico_City',
    )
    expect(metrics.people[0]).toMatchObject({ personId: 'p2', count: 2 })
    expect(metrics.people[0]?.reasons[0]?.count).toBe(2)
  })
})

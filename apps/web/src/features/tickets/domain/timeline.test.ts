import { describe, expect, it } from 'vitest'

import type { TicketTimelineEvent } from '../schemas'
import {
  formatDuration,
  timelineActionLabel,
  timelineDurations,
} from './timeline'

function event(
  id: number,
  action: string,
  createdAt: string,
): TicketTimelineEvent {
  return {
    id,
    action,
    actorId: 'user-1',
    actorName: 'Ana',
    entityType: 'ticket',
    data: {},
    createdAt,
  }
}

describe('línea de tiempo de tiquets', () => {
  it('calcula tiempo abierto, en atención y pausado', () => {
    const events = [
      event(1, 'created', '2026-01-01T10:00:00.000Z'),
      event(2, 'start', '2026-01-01T10:10:00.000Z'),
      event(3, 'pause', '2026-01-01T10:40:00.000Z'),
      event(4, 'resume', '2026-01-01T11:00:00.000Z'),
      event(5, 'resolved', '2026-01-01T11:20:00.000Z'),
    ]
    const durations = timelineDurations(events)
    expect(durations.openSeconds).toBe(600)
    expect(durations.attentionSeconds).toBe(3000)
    expect(durations.pausedSeconds).toBe(1200)
  })

  it('formatea duraciones y etiquetas', () => {
    expect(timelineActionLabel('start')).toBe('Tomó el tiquet')
    expect(formatDuration(30)).toBe('< 1 min')
    expect(formatDuration(3660)).toBe('1 h 1 min')
  })
})

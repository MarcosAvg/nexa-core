import type { TicketTimelineEvent } from '../schemas'
import { ticketOutcomeLabel } from './ticket-rules'

const ACTION_LABELS: Record<string, string> = {
  created: 'Tiquet creado',
  start: 'Tomó el tiquet',
  pause: 'Pausó el tiquet',
  resume: 'Reanudó el tiquet',
  reject: 'Rechazó el tiquet',
  cancel: 'Canceló el tiquet',
  resolved: 'Resolvió el tiquet',
  commented: 'Comentó',
  create: 'Creó la persona',
  modify: 'Modificó la persona',
  block: 'Bloqueó a la persona',
  termination: 'Dio de baja a la persona',
  access_updated: 'Actualizó accesos',
  replacement: 'Repuso un medio',
  assigned: 'Asignó un medio',
  repair: 'Registró reparación',
  no_change: 'Registró sin cambio',
}

const TERMINAL = new Set(['resolved', 'reject', 'cancel'])

export function timelineActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action
}

export function timelineEventDetail(event: TicketTimelineEvent): string | null {
  const parts: string[] = []
  if (typeof event.data.reason === 'string' && event.data.reason.trim()) {
    parts.push(event.data.reason.trim())
  }
  if (typeof event.data.outcome === 'string' && event.data.outcome.trim()) {
    parts.push(`Resultado: ${ticketOutcomeLabel(event.data.outcome.trim())}`)
  }
  if (typeof event.data.note === 'string' && event.data.note.trim()) {
    parts.push(event.data.note.trim())
  }
  return parts.length > 0 ? parts.join(' · ') : null
}

export type TimelineDurations = {
  openSeconds: number
  attentionSeconds: number
  pausedSeconds: number
}

type TimelineState = 'open' | 'attention' | 'paused' | 'ended'

function addInterval(
  durations: TimelineDurations,
  state: TimelineState,
  milliseconds: number,
) {
  if (milliseconds <= 0) return
  const seconds = milliseconds / 1000
  if (state === 'open') durations.openSeconds += seconds
  if (state === 'attention') durations.attentionSeconds += seconds
  if (state === 'paused') durations.pausedSeconds += seconds
}

function stateAfterAction(state: TimelineState, action: string): TimelineState {
  if (action === 'start' || action === 'resume') return 'attention'
  if (action === 'pause') return 'paused'
  if (TERMINAL.has(action)) return 'ended'
  return state
}

export function timelineDurations(
  events: TicketTimelineEvent[],
  nowMs: number = Date.now(),
): TimelineDurations {
  const durations: TimelineDurations = {
    openSeconds: 0,
    attentionSeconds: 0,
    pausedSeconds: 0,
  }
  const sorted = [...events].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id - b.id,
  )
  if (sorted.length === 0) return durations
  const first = sorted[0]
  if (!first) return durations
  let last = Date.parse(first.createdAt)
  let state: TimelineState = 'open'
  for (const event of sorted.slice(1)) {
    const time = Date.parse(event.createdAt)
    if (Number.isNaN(time)) continue
    addInterval(durations, state, time - last)
    last = time
    state = stateAfterAction(state, event.action)
  }
  if (state !== 'ended') addInterval(durations, state, nowMs - last)
  return durations
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  if (total < 60) return '< 1 min'
  const minutes = Math.floor(total / 60)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const restMinutes = minutes % 60
  if (hours < 24) {
    return restMinutes > 0 ? `${hours} h ${restMinutes} min` : `${hours} h`
  }
  const days = Math.floor(hours / 24)
  const restHours = hours % 24
  return restHours > 0 ? `${days} d ${restHours} h` : `${days} d`
}

import type { StatusTone } from '@/lib/status-tone'

import { PROVISIONAL_STATUSES, type ProvisionalStatus } from '../schemas'

const PROVISIONAL_STATUS_LABELS: Record<ProvisionalStatus, string> = {
  without_media: 'Sin medio',
  in_process: 'En proceso',
  pending_delivery: 'Pendiente de entrega',
  delivered: 'Entregado',
  blocked: 'Bloqueado',
}

const TONES: Record<ProvisionalStatus, StatusTone> = {
  without_media: 'neutral',
  in_process: 'info',
  pending_delivery: 'warning',
  delivered: 'success',
  blocked: 'destructive',
}

export function statusLabel(status: ProvisionalStatus): string {
  return PROVISIONAL_STATUS_LABELS[status]
}

export function statusTone(status: ProvisionalStatus): StatusTone {
  return TONES[status]
}

export const PROVISIONAL_STATUS_OPTIONS = PROVISIONAL_STATUSES.map(
  (status) => ({
    value: status,
    label: PROVISIONAL_STATUS_LABELS[status],
  }),
)

import type { StatusTone } from '@/lib/status-tone'

const SUCCESS = new Set([
  'resolved',
  'repaired',
  'returned',
  'reactivated',
  'unblocked',
])
const INFO = new Set([
  'created',
  'updated',
  'registered',
  'assigned',
  'started',
  'resumed',
  'commented',
  'attachment_added',
])
const DESTRUCTIVE = new Set([
  'deleted',
  'purged',
  'rejected',
  'cancelled',
  'blocked',
  'terminated',
])

export function auditActionTone(action: string): StatusTone {
  if (SUCCESS.has(action)) return 'success'
  if (INFO.has(action)) return 'info'
  if (DESTRUCTIVE.has(action)) return 'destructive'
  if (action === 'paused') return 'warning'
  return 'neutral'
}

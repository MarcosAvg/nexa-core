import type { StatusTone } from '@/lib/status-tone'

const SUCCESS = new Set([
  'resolved',
  'repaired',
  'returned',
  'reactivated',
  'unblocked',
  'delivered',
  'replacement',
])
const INFO = new Set([
  'created',
  'updated',
  'registered',
  'assigned',
  'started',
  'resumed',
  'commented',
  'scope_updated',
  'background_updated',
  'background_removed',
  'reordered',
  'programmed',
  'executed',
])
const DESTRUCTIVE = new Set([
  'deleted',
  'purged',
  'rejected',
  'cancelled',
  'blocked',
  'terminated',
  'retired',
  'revoked',
])
const WARNING = new Set(['paused', 'revoked_automatically'])

export function auditActionTone(action: string): StatusTone {
  if (SUCCESS.has(action)) return 'success'
  if (INFO.has(action)) return 'info'
  if (DESTRUCTIVE.has(action)) return 'destructive'
  if (WARNING.has(action)) return 'warning'
  return 'neutral'
}

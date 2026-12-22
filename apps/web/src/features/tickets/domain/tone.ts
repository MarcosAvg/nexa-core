import type { StatusTone } from '@/lib/status-tone'

export function ticketStatusTone(status: string): StatusTone {
  if (status === 'in_progress') return 'info'
  if (status === 'paused') return 'warning'
  if (status === 'resolved') return 'success'
  if (status === 'rejected' || status === 'cancelled') return 'destructive'
  return 'neutral'
}

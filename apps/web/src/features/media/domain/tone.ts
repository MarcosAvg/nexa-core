import type { StatusTone } from '@/lib/status-tone'

export function mediaStatusTone(status: string): StatusTone {
  if (status === 'assigned') return 'info'
  if (status === 'delivered') return 'success'
  if (status === 'blocked') return 'warning'
  if (status === 'retired') return 'destructive'
  return 'neutral'
}

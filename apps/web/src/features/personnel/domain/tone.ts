import type { StatusTone } from '@/lib/status-tone'

import type { Personnel } from '../schemas'

export function personnelStatusTone(
  status: Personnel['administrativeStatus'],
): StatusTone {
  if (status === 'active') return 'success'
  if (status === 'blocked') return 'warning'
  return 'neutral'
}

export function accessSituationTone(
  situation: Personnel['accessSituation'],
): StatusTone {
  if (situation === 'complete') return 'success'
  if (situation === 'partial') return 'warning'
  return 'neutral'
}

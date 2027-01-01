import type { ProvisionalAccessStatus } from './schemas.js'

export type MediaStatusCandidate = {
  status: string
  requiresProgramming: boolean
  programmed: boolean
}

function classifyCandidate(
  candidate: MediaStatusCandidate,
): ProvisionalAccessStatus | null {
  if (candidate.status === 'blocked') return 'blocked'
  if (candidate.status === 'delivered') {
    const pendingProgramming =
      candidate.requiresProgramming && !candidate.programmed
    return pendingProgramming ? 'in_process' : 'delivered'
  }
  if (candidate.status === 'assigned') {
    const pendingProgramming =
      candidate.requiresProgramming && !candidate.programmed
    return pendingProgramming ? 'in_process' : 'pending_delivery'
  }
  return null
}

const PRIORITY: ProvisionalAccessStatus[] = [
  'pending_delivery',
  'in_process',
  'delivered',
  'blocked',
]

/**
 * Snapshot status for a person considering only the active assignments of the
 * building's reference media types. Mirrors the old module priority:
 * pending delivery > in process > delivered > blocked > without media.
 */
export function classifyProvisionalAccessStatus(
  candidates: MediaStatusCandidate[],
): ProvisionalAccessStatus {
  const statuses = new Set<ProvisionalAccessStatus>()
  for (const candidate of candidates) {
    const status = classifyCandidate(candidate)
    if (status) statuses.add(status)
  }
  return PRIORITY.find((status) => statuses.has(status)) ?? 'without_media'
}

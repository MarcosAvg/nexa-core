import { useCallback, useMemo, useState } from 'react'

import {
  accessRequiredMediaTypeIds,
  removeMediaTypeFloors,
  type PersonAccessPayload,
} from '@/features/personnel'
import type { TicketMediaAssignment } from '../api/tickets-api'

export function useCreationMediaAssignments(
  access: PersonAccessPayload,
  setAccess: (next: PersonAccessPayload) => void,
) {
  const [assignments, setAssignments] = useState<
    Record<string, TicketMediaAssignment>
  >({})
  const requiredIds = useMemo(
    () => accessRequiredMediaTypeIds(access),
    [access],
  )

  const setAssignment = useCallback(
    (mediaTypeId: string, assignment: TicketMediaAssignment | null) => {
      setAssignments((current) => {
        const next = { ...current }
        if (assignment) next[mediaTypeId] = { ...assignment, mediaTypeId }
        else delete next[mediaTypeId]
        return next
      })
    },
    [],
  )

  const updateAccess = useCallback(
    (next: PersonAccessPayload) => {
      const required = new Set(accessRequiredMediaTypeIds(next))
      setAssignments((current) => {
        const entries = Object.entries(current).filter(([id]) =>
          required.has(id),
        )
        if (entries.length === Object.keys(current).length) return current
        return Object.fromEntries(entries)
      })
      setAccess(next)
    },
    [setAccess],
  )

  const clearType = useCallback(
    (mediaTypeId: string) => {
      setAssignment(mediaTypeId, null)
      updateAccess(removeMediaTypeFloors(access, mediaTypeId))
    },
    [access, setAssignment, updateAccess],
  )

  const reset = useCallback(() => setAssignments({}), [])

  const forSubmit = useCallback(
    () =>
      requiredIds.flatMap((id) => (assignments[id] ? [assignments[id]] : [])),
    [assignments, requiredIds],
  )

  return { setAssignment, clearType, updateAccess, reset, forSubmit }
}

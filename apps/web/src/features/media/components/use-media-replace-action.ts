import { useState } from 'react'

import type { AssignmentHistory } from '../schemas'

export function useMediaReplaceAction(
  activeAssignment: AssignmentHistory | null,
  canReplace: boolean,
) {
  const [showReplace, setShowReplace] = useState(false)
  const allowed = activeAssignment !== null && canReplace
  const onReplace = allowed ? () => setShowReplace(true) : undefined
  return {
    showReplace,
    closeReplace: () => setShowReplace(false),
    onReplace,
  }
}

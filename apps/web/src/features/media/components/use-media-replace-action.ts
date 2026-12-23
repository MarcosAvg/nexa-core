import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import type { AssignmentHistory, Media } from '../schemas'

export function useMediaReplaceAction(
  media: Media,
  activeAssignment: AssignmentHistory | null,
  canManage: boolean,
  canReplace: boolean,
) {
  const navigate = useNavigate()
  const [showReplace, setShowReplace] = useState(false)
  const allowed = activeAssignment !== null && canReplace
  const onReplace = allowed
    ? () => {
        if (!activeAssignment) return
        if (canManage) {
          setShowReplace(true)
          return
        }
        void navigate({
          to: '/tiquetes',
          search: {
            page: 1,
            status: '',
            type: '',
            create: 'replacement',
            targetMediaId: '',
            targetPersonId: activeAssignment.personId,
            oldMediaId: media.id,
          },
        })
      }
    : undefined
  return {
    showReplace,
    closeReplace: () => setShowReplace(false),
    onReplace,
  }
}

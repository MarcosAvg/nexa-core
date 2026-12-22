import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { apiErrorMessage } from '@/lib/api-error'
import { notificationsKeys } from '@/lib/query-keys'
import { markNotificationRead } from '../api/notifications-api'

export function useMarkNotificationOnOpen(
  id: string,
  readAt: string | null,
): () => void {
  const queryClient = useQueryClient()
  return () => {
    if (readAt) return
    void markNotificationRead(id)
      .then(() =>
        queryClient.invalidateQueries({ queryKey: notificationsKeys.root }),
      )
      .catch((error) => {
        toast.error(
          apiErrorMessage(
            error,
            'No se pudo marcar la notificación como leída',
          ),
        )
      })
  }
}

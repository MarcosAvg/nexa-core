import { useQuery } from '@tanstack/react-query'

import { notificationsKeys } from '@/lib/query-keys'
import { fetchUnreadNotificationCount } from '../api/notifications-api'

export function useUnreadNotifications(): number {
  const query = useQuery({
    queryKey: notificationsKeys.unread,
    queryFn: fetchUnreadNotificationCount,
    refetchInterval: 60_000,
  })
  return query.data ?? 0
}

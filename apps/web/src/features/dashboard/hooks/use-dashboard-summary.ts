import { useQuery } from '@tanstack/react-query'

import { useAuth } from '@/features/auth'
import { fetchMediaList, mediaSearchSchema } from '@/features/media'
import { useUnreadNotifications } from '@/features/notifications'
import { fetchPersonnel, personnelSearchSchema } from '@/features/personnel'
import { fetchTickets, ticketSearchSchema } from '@/features/tickets'
import { mediaKeys, personnelKeys, ticketsKeys } from '@/lib/query-keys'

export type DashboardSummary = {
  personnel: number | null
  media: number | null
  tickets: number | null
  unread: number
  loading: boolean
}

export function useDashboardSummary(): DashboardSummary {
  const { can } = useAuth()
  const unread = useUnreadNotifications()
  const personnelQuery = useQuery({
    queryKey: personnelKeys.list('dashboard'),
    queryFn: () => fetchPersonnel(personnelSearchSchema.parse({ page: 1 })),
    enabled: can('personnel.view'),
  })
  const mediaQuery = useQuery({
    queryKey: mediaKeys.list('dashboard'),
    queryFn: () => fetchMediaList(mediaSearchSchema.parse({ page: 1 })),
    enabled: can('media.view'),
  })
  const ticketsQuery = useQuery({
    queryKey: ticketsKeys.list('dashboard'),
    queryFn: () => fetchTickets(ticketSearchSchema.parse({ page: 1 })),
    enabled: can('tickets.view'),
  })
  return {
    personnel: personnelQuery.data?.total ?? null,
    media: mediaQuery.data?.total ?? null,
    tickets: ticketsQuery.data?.total ?? null,
    unread,
    loading:
      personnelQuery.isLoading ||
      mediaQuery.isLoading ||
      ticketsQuery.isLoading,
  }
}

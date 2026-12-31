import { useQuery, type UseQueryResult } from '@tanstack/react-query'

import { useAuth, type Capability } from '@/features/auth'
import { dashboardKeys } from '@/lib/query-keys'
import {
  fetchMediaDashboard,
  fetchPersonnelDashboard,
  fetchTicketDashboard,
} from '../api/dashboard-api'
import type {
  MediaDashboard,
  PersonnelDashboard,
  TicketDashboard,
} from '../schemas'

type DashboardResult<T> = { enabled: boolean } & UseQueryResult<T>

function useDashboardQuery<T>(
  capability: Capability,
  key: readonly unknown[],
  queryFn: () => Promise<T>,
): DashboardResult<T> {
  const { can } = useAuth()
  const enabled = can(capability)
  const query = useQuery({ queryKey: key, queryFn, enabled })
  return { enabled, ...query }
}

export function usePersonnelDashboard(): DashboardResult<PersonnelDashboard> {
  return useDashboardQuery(
    'personnel.view',
    dashboardKeys.personnel,
    fetchPersonnelDashboard,
  )
}

export function useMediaDashboard(): DashboardResult<MediaDashboard> {
  return useDashboardQuery(
    'media.view',
    dashboardKeys.media,
    fetchMediaDashboard,
  )
}

export function useTicketDashboard(): DashboardResult<TicketDashboard> {
  return useDashboardQuery(
    'tickets.view',
    dashboardKeys.tickets,
    fetchTicketDashboard,
  )
}

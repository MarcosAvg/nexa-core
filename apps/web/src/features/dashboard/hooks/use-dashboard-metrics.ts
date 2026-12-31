import {
  keepPreviousData,
  useQuery,
  type UseQueryResult,
} from '@tanstack/react-query'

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
import { useDashboardFilters } from './dashboard-filters-context'

type DashboardResult<T> = { enabled: boolean } & UseQueryResult<T>

function useDashboardQuery<T>(
  capability: Capability,
  key: readonly unknown[],
  queryFn: () => Promise<T>,
): DashboardResult<T> {
  const { can } = useAuth()
  const enabled = can(capability)
  const query = useQuery({
    queryKey: key,
    queryFn,
    enabled,
    placeholderData: keepPreviousData,
  })
  return { enabled, ...query }
}

export function usePersonnelDashboard(): DashboardResult<PersonnelDashboard> {
  const { filters } = useDashboardFilters()
  const key = [
    filters.pBuilding,
    filters.pFloor,
    filters.pUnit,
    filters.pStatus,
    filters.pAccess,
  ].join('|')
  return useDashboardQuery('personnel.view', dashboardKeys.personnel(key), () =>
    fetchPersonnelDashboard(filters),
  )
}

export function useMediaDashboard(): DashboardResult<MediaDashboard> {
  const { filters } = useDashboardFilters()
  return useDashboardQuery(
    'media.view',
    dashboardKeys.media(filters.mType ?? ''),
    () => fetchMediaDashboard(filters),
  )
}

export function useTicketDashboard(): DashboardResult<TicketDashboard> {
  const { filters } = useDashboardFilters()
  const key = [
    filters.tStatus,
    filters.tType,
    filters.tOutcome,
    filters.tAge,
  ].join('|')
  return useDashboardQuery('tickets.view', dashboardKeys.tickets(key), () =>
    fetchTicketDashboard(filters),
  )
}

import { apiFetch } from '@/lib/api-client'
import {
  mediaDashboardSchema,
  personnelDashboardSchema,
  ticketDashboardSchema,
  type DashboardSearch,
  type MediaDashboard,
  type PersonnelDashboard,
  type TicketDashboard,
} from '../schemas'

function queryString(params: URLSearchParams): string {
  const value = params.toString()
  return value ? `?${value}` : ''
}

export async function fetchPersonnelDashboard(
  filters: DashboardSearch,
): Promise<PersonnelDashboard> {
  const params = new URLSearchParams()
  if (filters.pBuilding) params.set('buildingId', filters.pBuilding)
  if (filters.pFloor) params.set('floorId', filters.pFloor)
  if (filters.pUnit) params.set('organizationalUnitId', filters.pUnit)
  if (filters.pStatus) params.set('administrativeStatus', filters.pStatus)
  if (filters.pAccess) params.set('accessSituation', filters.pAccess)
  const data = await apiFetch<unknown>(
    `/api/dashboard/personnel${queryString(params)}`,
  )
  return personnelDashboardSchema.parse(data)
}

export async function fetchMediaDashboard(
  filters: DashboardSearch,
): Promise<MediaDashboard> {
  const params = new URLSearchParams()
  if (filters.mType) params.set('mediaTypeId', filters.mType)
  const data = await apiFetch<unknown>(
    `/api/dashboard/media${queryString(params)}`,
  )
  return mediaDashboardSchema.parse(data)
}

export async function fetchTicketDashboard(
  filters: DashboardSearch,
): Promise<TicketDashboard> {
  const params = new URLSearchParams()
  if (filters.tStatus) params.set('status', filters.tStatus)
  if (filters.tType) params.set('type', filters.tType)
  if (filters.tOutcome) params.set('outcome', filters.tOutcome)
  if (filters.tAge) params.set('activeAge', filters.tAge)
  const data = await apiFetch<unknown>(
    `/api/dashboard/tickets${queryString(params)}`,
  )
  return ticketDashboardSchema.parse(data)
}

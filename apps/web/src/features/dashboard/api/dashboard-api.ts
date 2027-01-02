import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import {
  mediaDashboardSchema,
  personnelDashboardSchema,
  personnelGrowthSchema,
  provisionalDashboardSchema,
  ticketDashboardSchema,
  type MediaDashboard,
  type PersonnelDashboard,
  type PersonnelGrowth,
  type ProvisionalDashboard,
  type PersonnelGrowthQuery,
  type TicketDashboard,
} from '../schemas'

function growthParams(query: PersonnelGrowthQuery): URLSearchParams {
  const params = new URLSearchParams()
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  if (query.mediaTypeId) params.set('mediaTypeId', query.mediaTypeId)
  return params
}

function growthUrl(path: string, query: PersonnelGrowthQuery): string {
  const params = growthParams(query).toString()
  return `${path}${params ? `?${params}` : ''}`
}

export async function fetchPersonnelDashboard(): Promise<PersonnelDashboard> {
  const data = await apiFetch<unknown>('/api/dashboard/personnel')
  return personnelDashboardSchema.parse(data)
}

export async function fetchPersonnelGrowth(
  query: PersonnelGrowthQuery,
): Promise<PersonnelGrowth> {
  const data = await apiFetch<unknown>(
    growthUrl('/api/dashboard/personnel/growth', query),
  )
  return personnelGrowthSchema.parse(data)
}

export function downloadPersonnelGrowthExport(
  query: PersonnelGrowthQuery,
): Promise<Blob> {
  return apiFetchBlob(
    growthUrl('/api/dashboard/personnel/growth/export', query),
  )
}

export async function fetchMediaDashboard(): Promise<MediaDashboard> {
  const data = await apiFetch<unknown>('/api/dashboard/media')
  return mediaDashboardSchema.parse(data)
}

export async function fetchTicketDashboard(): Promise<TicketDashboard> {
  const data = await apiFetch<unknown>('/api/dashboard/tickets')
  return ticketDashboardSchema.parse(data)
}

export async function fetchProvisionalDashboard(): Promise<ProvisionalDashboard> {
  const data = await apiFetch<unknown>('/api/dashboard/provisional')
  return provisionalDashboardSchema.parse(data)
}

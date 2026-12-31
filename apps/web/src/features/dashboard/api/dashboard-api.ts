import { apiFetch } from '@/lib/api-client'
import {
  mediaDashboardSchema,
  personnelDashboardSchema,
  ticketDashboardSchema,
  type MediaDashboard,
  type PersonnelDashboard,
  type TicketDashboard,
} from '../schemas'

export async function fetchPersonnelDashboard(): Promise<PersonnelDashboard> {
  const data = await apiFetch<unknown>('/api/dashboard/personnel')
  return personnelDashboardSchema.parse(data)
}

export async function fetchMediaDashboard(): Promise<MediaDashboard> {
  const data = await apiFetch<unknown>('/api/dashboard/media')
  return mediaDashboardSchema.parse(data)
}

export async function fetchTicketDashboard(): Promise<TicketDashboard> {
  const data = await apiFetch<unknown>('/api/dashboard/tickets')
  return ticketDashboardSchema.parse(data)
}

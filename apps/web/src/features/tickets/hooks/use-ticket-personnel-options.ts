import { useQuery } from '@tanstack/react-query'

import { fetchUserOptions } from '@/features/authorization'
import { useAuth } from '@/features/auth'
import { ticketsKeys } from '@/lib/query-keys'
import { fetchTicketOptions } from '../api/tickets-api'

const EMPTY_OPTIONS = {
  organizationalUnits: [],
  locationNodes: [],
  schedules: [],
  media: [],
  mediaTypes: [],
}

export function useTicketPersonnelOptions(enabled = true) {
  const canUsers = useAuth().can('users.view')
  const options = useQuery({
    queryKey: ticketsKeys.options,
    queryFn: fetchTicketOptions,
    enabled,
  })
  const accounts = useQuery({
    queryKey: ['authorization', 'user-options'],
    queryFn: fetchUserOptions,
    enabled: enabled && canUsers,
  })
  const data = options.data ?? EMPTY_OPTIONS
  return {
    units: data.organizationalUnits,
    nodes: data.locationNodes,
    accounts: accounts.data ?? [],
    schedules: data.schedules,
    media: data.media,
    mediaTypes: data.mediaTypes,
    isLoading: options.isLoading || accounts.isLoading,
    error: options.error ?? accounts.error,
  }
}

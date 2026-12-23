import { useQuery } from '@tanstack/react-query'

import { fetchUserOptions } from '@/features/authorization'
import { useAuth } from '@/features/auth'
import { ticketsKeys } from '@/lib/query-keys'
import { fetchTicketOptions } from '../api/tickets-api'

export function useTicketPersonnelOptions() {
  const canUsers = useAuth().can('users.view')
  const options = useQuery({
    queryKey: ticketsKeys.options,
    queryFn: fetchTicketOptions,
  })
  const accounts = useQuery({
    queryKey: ['authorization', 'user-options'],
    queryFn: fetchUserOptions,
    enabled: canUsers,
  })
  return {
    units: options.data?.organizationalUnits ?? [],
    nodes: options.data?.locationNodes ?? [],
    accounts: accounts.data ?? [],
    schedules: options.data?.schedules ?? [],
    error: options.error ?? accounts.error,
  }
}

import { useQuery } from '@tanstack/react-query'

import { fetchUserOptions } from '@/features/authorization'
import { useAuth } from '@/features/auth'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
  fetchSchedules,
} from '@/features/structure'
import { structureKeys } from '@/lib/query-keys'

export function usePersonnelFormOptions() {
  const canUsers = useAuth().can('users.view')
  const units = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
  })
  const nodes = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
  })
  const accounts = useQuery({
    queryKey: ['authorization', 'user-options'],
    queryFn: fetchUserOptions,
    enabled: canUsers,
  })
  const schedules = useQuery({
    queryKey: structureKeys.schedules,
    queryFn: fetchSchedules,
  })
  return {
    units: units.data ?? [],
    nodes: nodes.data ?? [],
    accounts: accounts.data ?? [],
    schedules: schedules.data ?? [],
    error: units.error ?? nodes.error ?? accounts.error ?? schedules.error,
  }
}

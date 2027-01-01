import { useQuery } from '@tanstack/react-query'

import { useAuth } from '@/features/auth'
import { fetchMediaList, mediaSearchSchema } from '@/features/media'
import { fetchPersonnel, personnelSearchSchema } from '@/features/personnel'
import { globalSearchKeys } from '@/lib/query-keys'

function canSearch(enabled: boolean, term: string, allowed: boolean) {
  return enabled && term.length >= 2 && allowed
}

function isLoadingFor(active: boolean, loading: boolean) {
  return active && loading
}

export function useGlobalSearch(term: string, enabled: boolean) {
  const { can } = useAuth()
  const normalized = term.trim()
  const canPeople = canSearch(enabled, normalized, can('personnel.view'))
  const canMedia = canSearch(enabled, normalized, can('media.view'))
  const personnelQuery = useQuery({
    queryKey: globalSearchKeys.personnel(normalized),
    queryFn: async () =>
      (
        await fetchPersonnel(
          personnelSearchSchema.parse({ page: 1, search: normalized }),
        )
      ).items.slice(0, 5),
    enabled: canPeople,
  })
  const mediaQuery = useQuery({
    queryKey: globalSearchKeys.media(normalized),
    queryFn: async () =>
      (
        await fetchMediaList(
          mediaSearchSchema.parse({ page: 1, search: normalized }),
        )
      ).items.slice(0, 5),
    enabled: canMedia,
  })
  return {
    personnel: canPeople ? (personnelQuery.data ?? []) : [],
    media: canMedia ? (mediaQuery.data ?? []) : [],
    isLoading:
      isLoadingFor(canPeople, personnelQuery.isLoading) ||
      isLoadingFor(canMedia, mediaQuery.isLoading),
    error: personnelQuery.error ?? mediaQuery.error,
  }
}

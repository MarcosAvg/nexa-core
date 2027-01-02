import { useQuery } from '@tanstack/react-query'

import { provisionalAccessKeys } from '@/lib/query-keys'

import { lookupProvisionalPersons } from '../api/provisional-access-api'

export function usePersonSuggestions(term: string, enabled: boolean) {
  const trimmed = term.trim()
  return useQuery({
    queryKey: provisionalAccessKeys.persons(trimmed),
    queryFn: () => lookupProvisionalPersons(trimmed),
    enabled: enabled && trimmed.length >= 2,
  })
}

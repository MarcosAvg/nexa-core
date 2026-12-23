import { useQuery } from '@tanstack/react-query'

import { useAuth } from '@/features/auth'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { fetchDuplicateCandidates } from '../api/personnel-api'
import { findPossibleDuplicates } from '../domain/duplicates'

export function useDuplicatePeople(
  firstName: string,
  lastName: string,
  excludeId?: string,
) {
  const canView = useAuth().can('personnel.view')
  const debouncedFirst = useDebouncedValue(firstName.trim(), 300)
  const debouncedLast = useDebouncedValue(lastName.trim(), 300)
  const enabled =
    canView && debouncedFirst.length > 0 && debouncedLast.length > 0
  const query = useQuery({
    queryKey: ['personnel', 'duplicates', debouncedLast],
    queryFn: () => fetchDuplicateCandidates(debouncedLast),
    enabled,
  })
  const duplicates = enabled
    ? findPossibleDuplicates(query.data ?? [], {
        firstName: debouncedFirst,
        lastName: debouncedLast,
        excludeId,
      })
    : []
  return {
    duplicates,
    isChecking: enabled && query.isFetching,
    canCheck: canView && debouncedFirst.length > 0 && debouncedLast.length > 0,
    checked: enabled && query.isSuccess,
  }
}

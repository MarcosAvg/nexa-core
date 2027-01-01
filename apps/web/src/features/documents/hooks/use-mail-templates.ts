import { useQuery } from '@tanstack/react-query'

import { documentKeys } from '@/lib/query-keys'
import { fetchMailTemplates } from '../api/documents-api'

export function useMailTemplates() {
  return useQuery({
    queryKey: documentKeys.mailTemplates,
    queryFn: fetchMailTemplates,
  })
}

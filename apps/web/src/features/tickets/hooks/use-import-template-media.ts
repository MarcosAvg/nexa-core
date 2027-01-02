import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { ticketsKeys } from '@/lib/query-keys'
import { fetchTicketImportOptions } from '../api/ticket-import-api'

function toggleSelection(selected: string[], id: string): string[] {
  if (!selected.includes(id)) return [...selected, id]
  if (selected.length <= 1) return selected
  return selected.filter((item) => item !== id)
}

export function useImportTemplateMedia() {
  const query = useQuery({
    queryKey: ticketsKeys.importOptions,
    queryFn: fetchTicketImportOptions,
  })
  const [selected, setSelected] = useState<string[] | null>(null)
  const mediaTypes = query.data?.mediaTypes ?? []
  const allIds = mediaTypes.map((type) => type.id)
  const selectedIds =
    selected === null ? allIds : selected.filter((id) => allIds.includes(id))
  function toggle(id: string) {
    setSelected(toggleSelection(selectedIds, id))
  }
  return {
    mediaTypes,
    selectedIds,
    isLoading: query.isLoading,
    error: query.error,
    toggle,
    canDownload: allIds.length === 0 || selectedIds.length > 0,
  }
}

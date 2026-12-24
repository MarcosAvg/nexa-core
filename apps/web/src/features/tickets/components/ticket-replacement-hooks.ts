import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ticketsKeys } from '@/lib/query-keys'
import {
  fetchTicketMediaOptions,
  fetchTicketResolveMediaContext,
  resolveTicket,
  type ResolveTicketPayload,
} from '../api/tickets-api'
import type { ResolveFormValues, TicketDetail } from '../schemas'

export type OldMediaOption = {
  id: string
  identifier: string | null
  mediaTypeId: string
  mediaTypeName: string
  status: string
}

type TicketMedia = {
  id: string
  identifier: string | null
  mediaTypeId: string
  mediaTypeName: string
  status: string
}

function toOldMedia(item: TicketMedia): OldMediaOption {
  return {
    id: item.id,
    identifier: item.identifier,
    mediaTypeId: item.mediaTypeId,
    mediaTypeName: item.mediaTypeName,
    status: item.status,
  }
}

export function useReplacementOldMedia(ticket: TicketDetail) {
  const query = useQuery({
    queryKey: ticketsKeys.resolveContext(ticket.id),
    queryFn: () => fetchTicketResolveMediaContext(ticket.id),
    enabled: ticket.type === 'replacement',
  })
  const data = query.data
  const options: OldMediaOption[] = []
  if (data) {
    for (const item of data.media) options.push(toOldMedia(item))
    if (data.targetMedia) options.push(toOldMedia(data.targetMedia))
  }
  return {
    options,
    loading: query.isLoading,
    error: query.error,
  }
}

function matchingMedia(
  media: Array<TicketMedia & { mediaTypeColor: string }> | undefined,
  search: string,
) {
  if (!media) return []
  const needle = search.trim().toLocaleLowerCase('es-MX')
  return media
    .filter((item) => {
      if (!needle) return true
      return (item.identifier ?? '').toLocaleLowerCase('es-MX').includes(needle)
    })
    .map(toOldMedia)
}

export function useAvailableReplacement(
  ticketId: string,
  oldMedia: OldMediaOption | undefined,
  search: string,
) {
  const mediaTypeId = oldMedia?.mediaTypeId ?? ''
  const query = useQuery({
    queryKey: ticketsKeys.mediaOptions(ticketId, mediaTypeId),
    queryFn: () => fetchTicketMediaOptions(ticketId, mediaTypeId),
    enabled: Boolean(mediaTypeId),
  })
  const items = matchingMedia(query.data?.items, search)
  const data = {
    items,
    total: items.length,
    page: 1,
    pageSize: Math.max(items.length, 10),
  }
  return { query, data }
}

export function replacementPayload(
  values: ResolveFormValues,
): ResolveTicketPayload {
  const oldMediaAction =
    values.oldMediaAction === 'return' ? 'return' : 'retire'
  return {
    note: values.note?.trim() || undefined,
    oldMediaId: values.oldMediaId,
    oldMediaAction,
    replacementMediaId: values.replacementMediaId,
  }
}

export function useReplacementMutation(ticketId: string, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: ResolveTicketPayload) =>
      resolveTicket(ticketId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success('Tiquet resuelto')
      onClose()
    },
  })
}

export function requestedString(ticket: TicketDetail, key: string): string {
  const value = ticket.requestData[key]
  return typeof value === 'string' ? value : ''
}

export function initialOldMediaId(ticket: TicketDetail): string {
  return requestedString(ticket, 'oldMediaId') || ticket.targetMediaId || ''
}

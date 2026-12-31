import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { useConfirmAction } from '@/components/shared/use-confirm-action'
import type { MediaDestination } from '@/features/media'
import { ticketsKeys } from '@/lib/query-keys'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import {
  fetchTicketMediaOptions,
  fetchTicketResolveMediaContext,
  resolveTicket,
  type ResolveTicketPayload,
} from '../api/tickets-api'
import { filterTicketMedia } from '../domain/media-options'
import type { TicketDetail } from '../schemas'

export type FailureOutcome = 'repaired' | 'no_change' | 'replaced' | ''

const PAGE_SIZE = 10

function useFailureQueries(ticketId: string) {
  const context = useQuery({
    queryKey: ticketsKeys.resolveContext(ticketId),
    queryFn: () => fetchTicketResolveMediaContext(ticketId),
  })
  const targetMedia = context.data?.targetMedia ?? null
  const mediaTypeId = targetMedia?.mediaTypeId ?? ''
  const media = useQuery({
    queryKey: ticketsKeys.mediaOptions(ticketId, mediaTypeId),
    queryFn: () => fetchTicketMediaOptions(ticketId, mediaTypeId),
    enabled: Boolean(mediaTypeId),
  })
  return { context, targetMedia, media }
}

function useFailureState() {
  const [outcome, setOutcome] = useState<FailureOutcome>('')
  const [oldMediaAction, setOldMediaAction] =
    useState<MediaDestination>('retire')
  const [search, setSearch] = useState('')
  const [replacementId, setReplacementId] = useState('')
  const [page, setPage] = useState(1)
  const [note, setNote] = useState('')
  const changeOutcome = (value: FailureOutcome) => {
    setOutcome(value)
    if (value !== 'replaced') {
      setSearch('')
      setReplacementId('')
      setPage(1)
    }
  }
  const changeSearch = (value: string) => {
    setSearch(value)
    setReplacementId('')
    setPage(1)
  }
  return {
    outcome,
    changeOutcome,
    oldMediaAction,
    setOldMediaAction,
    search,
    changeSearch,
    replacementId,
    selectMedia: (id: string) => setReplacementId(id),
    page,
    setPage,
    note,
    setNote,
  }
}

function usePagedMedia(
  media: Parameters<typeof filterTicketMedia>[0],
  search: string,
  page: number,
) {
  const debounced = useDebouncedValue(search, 300)
  const items = useMemo(
    () => filterTicketMedia(media, debounced),
    [media, debounced],
  )
  return {
    items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: items.length,
    pageSize: PAGE_SIZE,
  }
}

function useFailureMutation(ticketId: string, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: ResolveTicketPayload) =>
      resolveTicket(ticketId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['personnel'] }),
        queryClient.invalidateQueries({ queryKey: ['media'] }),
        queryClient.invalidateQueries({ queryKey: ['documents'] }),
      ])
      toast.success('Tiquet resuelto')
      onClose()
    },
  })
}

function destinationLabel(action: MediaDestination) {
  return action === 'return'
    ? 'disponible nuevamente en inventario'
    : 'dado de baja definitiva'
}

function submitFailure(input: {
  outcome: FailureOutcome
  replacementId: string
  oldMediaAction: MediaDestination
  targetMedia: { identifier: string | null; mediaTypeName: string } | null
  note: string
  mutate: (payload: ResolveTicketPayload) => void
  ask: ReturnType<typeof useConfirmAction>['ask']
}) {
  const note = input.note.trim() || undefined
  if (input.outcome !== 'replaced') {
    if (input.outcome) input.mutate({ outcome: input.outcome, note })
    return
  }
  if (!input.replacementId || !input.targetMedia) return
  const label = `${input.targetMedia.mediaTypeName} · ${input.targetMedia.identifier ?? 'Sin folio'}`
  input.ask({
    title: 'Reponer medio',
    message: `Se repondrá ${label}. El medio anterior quedará ${destinationLabel(input.oldMediaAction)} y el nuevo quedará asignado a la persona.`,
    confirmLabel: 'Reponer',
    tone: 'warning',
    onConfirm: () =>
      input.mutate({
        outcome: 'replaced',
        replacementMediaId: input.replacementId,
        oldMediaAction: input.oldMediaAction,
        note,
      }),
  })
}

function canSubmit(
  outcome: FailureOutcome,
  replacementId: string,
  hasTarget: boolean,
  canReplace: boolean,
) {
  if (!outcome) return false
  if (outcome !== 'replaced') return true
  return Boolean(canReplace && replacementId && hasTarget)
}

export function useTicketFailureResolution(input: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const { ticket, onClose } = input
  const state = useFailureState()
  const queries = useFailureQueries(ticket.id)
  const paged = usePagedMedia(
    queries.media.data?.items ?? [],
    state.search,
    state.page,
  )
  const mutation = useFailureMutation(ticket.id, onClose)
  const confirm = useConfirmAction()
  const canReplace =
    queries.targetMedia?.status === 'assigned' ||
    queries.targetMedia?.status === 'delivered'
  const disabled = !canSubmit(
    state.outcome,
    state.replacementId,
    Boolean(queries.targetMedia),
    canReplace,
  )
  const submit = () => {
    if (disabled) return
    submitFailure({
      outcome: state.outcome,
      replacementId: state.replacementId,
      oldMediaAction: state.oldMediaAction,
      targetMedia: queries.targetMedia,
      note: state.note,
      mutate: mutation.mutate,
      ask: confirm.ask,
    })
  }
  return {
    ...state,
    ...queries,
    ...paged,
    mutation,
    submit,
    canReplace,
    confirmDialog: confirm.dialog,
    disabled,
    submitLabel:
      state.outcome === 'replaced' ? 'Reponer y resolver' : 'Resolver',
    loadError: queries.context.error,
    loading: queries.context.isLoading,
  }
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { useConfirmAction } from '@/components/shared/use-confirm-action'
import {
  canCreateMedia,
  isExactAvailable,
  lookupMediaByIdentifier,
  toAvailableMediaOption,
  type AvailableMediaOption,
  type Media,
} from '@/features/media'
import type { Personnel } from '@/features/personnel'
import { mediaKeys } from '@/lib/query-keys'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { resolveTicket, type ResolveTicketPayload } from '../api/tickets-api'
import type {
  TicketAssignableMedia,
  TicketDetail,
  TicketOptions,
} from '../schemas'

const PAGE_SIZE = 10

function toAvailableOption(media: TicketAssignableMedia): AvailableMediaOption {
  return {
    id: media.id,
    identifier: media.identifier,
    label: `${media.identifier ?? 'Sin folio'} · ${media.mediaTypeName}`,
    mediaTypeId: media.mediaTypeId,
    mediaTypeName: media.mediaTypeName,
    mediaTypeColor: media.mediaTypeColor,
    typeBuildingIds: media.typeBuildingIds,
    requiresProgramming: media.requiresProgramming,
    requiresResponsiva: media.requiresResponsiva,
  }
}

function filterMedia(
  media: TicketAssignableMedia[],
  search: string,
): AvailableMediaOption[] {
  const needle = search.trim().toLocaleLowerCase('es-MX')
  return media
    .filter(
      (item) =>
        !needle ||
        (item.identifier ?? '').toLocaleLowerCase('es-MX').includes(needle),
    )
    .map(toAvailableOption)
}

function resolveCanCreate(input: {
  mediaTypeId: string
  requiresIdentifier: boolean
  trimmed: string
  checking: boolean
  exact: Media | null
}): boolean {
  if (input.checking || input.exact !== null) return false
  if (!input.trimmed) return !input.requiresIdentifier
  return canCreateMedia({
    typeId: input.mediaTypeId,
    identifier: input.trimmed,
    checking: input.checking,
    exact: input.exact,
  })
}

function lookupState(
  trimmed: string,
  debounced: string,
  query: { isFetching: boolean; isSuccess: boolean },
) {
  const checking =
    trimmed.length > 0 && (debounced !== trimmed || query.isFetching)
  const checked = Boolean(
    trimmed && debounced === trimmed && !query.isFetching && query.isSuccess,
  )
  return { checking, checked }
}

function exactOptionFor(input: {
  exact: Media | null
  mediaTypeId: string
  trimmed: string
  checking: boolean
}) {
  if (!input.trimmed || input.checking) return null
  return isExactAvailable(input.exact, input.mediaTypeId)
    ? toAvailableMediaOption(input.exact)
    : null
}

function useAssignmentLookup(
  mediaType: TicketOptions['mediaTypes'][number],
  trimmed: string,
) {
  const debounced = useDebouncedValue(trimmed, 300)
  const lookup = useQuery({
    queryKey: mediaKeys.lookup(debounced, mediaType.id),
    queryFn: () =>
      lookupMediaByIdentifier({
        identifier: debounced,
        mediaTypeId: mediaType.id,
      }),
    enabled: Boolean(mediaType.id) && debounced.length > 0,
  })
  const exact = lookup.data ?? null
  const { checking, checked } = lookupState(trimmed, debounced, lookup)
  const exactOption = exactOptionFor({
    exact,
    mediaTypeId: mediaType.id,
    trimmed,
    checking,
  })
  const canCreate = resolveCanCreate({
    mediaTypeId: mediaType.id,
    requiresIdentifier: mediaType.requiresIdentifier,
    trimmed,
    checking,
    exact,
  })
  return { debounced, exact, checking, checked, exactOption, canCreate }
}

function useAssignmentPicker(
  mediaType: TicketOptions['mediaTypes'][number],
  availableMedia: TicketAssignableMedia[],
) {
  const [identifier, setIdentifier] = useState('')
  const [selected, setSelected] = useState<AvailableMediaOption | null>(null)
  const [confirmCreate, setConfirmCreate] = useState(false)
  const [page, setPage] = useState(1)
  const trimmed = identifier.trim()
  const lookup = useAssignmentLookup(mediaType, trimmed)
  const selection = selected ?? lookup.exactOption
  const filtered = useMemo(
    () => filterMedia(availableMedia, lookup.debounced),
    [availableMedia, lookup.debounced],
  )
  const changeIdentifier = (value: string) => {
    setIdentifier(value)
    setSelected(null)
    setConfirmCreate(false)
    setPage(1)
  }
  const selectOption = (option: AvailableMediaOption) => {
    setSelected(option)
    setIdentifier(option.identifier ?? '')
    setConfirmCreate(false)
  }
  const clearSelection = () => {
    setSelected(null)
    setIdentifier('')
    setConfirmCreate(false)
    setPage(1)
  }
  return {
    ...lookup,
    identifier,
    trimmed,
    selection,
    confirmCreate,
    setConfirmCreate,
    page,
    setPage,
    items: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: filtered.length,
    pageSize: PAGE_SIZE,
    changeIdentifier,
    selectOption,
    clearSelection,
  }
}

function useResolveMutation(ticketId: string, onClose: () => void) {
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

function submitAssignment(input: {
  personName: string
  trimmed: string
  selection: AvailableMediaOption | null
  canCreate: boolean
  confirmCreate: boolean
  setConfirmCreate: (value: boolean) => void
  note: string
  mutate: (payload: ResolveTicketPayload) => void
  ask: ReturnType<typeof useConfirmAction>['ask']
}) {
  const resolutionNote = input.note.trim() || undefined
  const selection = input.selection
  if (selection) {
    input.ask({
      title: 'Resolver asignación',
      message: `Se asignará ${selection.label} a ${input.personName}.`,
      confirmLabel: 'Resolver',
      tone: 'default',
      onConfirm: () =>
        input.mutate({ mediaId: selection.id, note: resolutionNote }),
    })
    return
  }
  if (!input.canCreate) return
  if (!input.confirmCreate) {
    input.setConfirmCreate(true)
    return
  }
  input.ask({
    title: 'Crear y resolver asignación',
    message: `Se creará el folio ${input.trimmed || 'sin folio'} y se asignará a ${input.personName}.`,
    confirmLabel: 'Crear y resolver',
    tone: 'default',
    onConfirm: () =>
      input.mutate({ newMediaIdentifier: input.trimmed, note: resolutionNote }),
  })
}

function submitLabel(
  selection: AvailableMediaOption | null,
  canCreate: boolean,
  confirmCreate: boolean,
) {
  if (selection || !canCreate) return 'Resolver'
  return confirmCreate ? 'Sí, crear y resolver' : 'Crear y resolver'
}

export function useTicketAssignment(input: {
  ticket: TicketDetail
  mediaType: TicketOptions['mediaTypes'][number]
  availableMedia: TicketAssignableMedia[]
  person: Personnel
  onClose: () => void
}) {
  const { ticket, mediaType, availableMedia, person, onClose } = input
  const [note, setNote] = useState('')
  const confirm = useConfirmAction()
  const picker = useAssignmentPicker(mediaType, availableMedia)
  const mutation = useResolveMutation(ticket.id, onClose)
  const submit = () =>
    submitAssignment({
      personName: `${person.firstName} ${person.lastName}`,
      trimmed: picker.trimmed,
      selection: picker.selection,
      canCreate: picker.canCreate,
      confirmCreate: picker.confirmCreate,
      setConfirmCreate: picker.setConfirmCreate,
      note,
      mutate: mutation.mutate,
      ask: confirm.ask,
    })
  return {
    ...picker,
    note,
    setNote,
    mutation,
    submit,
    disabled: !picker.selection && !picker.canCreate,
    submitLabel: submitLabel(
      picker.selection,
      picker.canCreate,
      picker.confirmCreate,
    ),
    confirmDialog: confirm.dialog,
  }
}

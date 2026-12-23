import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { useDebouncedValue } from '@/lib/use-debounced-value'
import {
  assignMedia,
  createAndAssignMedia,
  fetchAssignableMediaTypes,
  fetchAvailableMediaPage,
  lookupMediaByIdentifier,
  toAvailableMediaOption,
  type AvailableMediaOption,
} from '../api/media-api'
import {
  assignActionLabel,
  canCreateMedia,
  isExactAvailable,
} from '../domain/assign-selection'

type AssignAction =
  | { kind: 'assign'; mediaId: string; personId: string }
  | {
      kind: 'create'
      mediaTypeId: string
      identifier: string
      personId: string
    }

async function runAssignAction(action: AssignAction) {
  if (action.kind === 'assign') {
    await assignMedia(action.mediaId, action.personId)
    return 'assigned'
  }
  await createAndAssignMedia({
    mediaTypeId: action.mediaTypeId,
    identifier: action.identifier,
    notes: null,
    personId: action.personId,
  })
  return 'created'
}

function useAssignMutation(onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: runAssignAction,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success(
        result === 'assigned' ? 'Medio asignado' : 'Medio creado y asignado',
      )
      onClose()
    },
  })
}

function useMediaAssignQueries(search: string, typeId: string, page: number) {
  const trimmed = search.trim()
  const debounced = useDebouncedValue(trimmed, 300)
  const lookupLoading = debounced !== trimmed
  const typesQuery = useQuery({
    queryKey: ['media', 'assignable-types'],
    queryFn: fetchAssignableMediaTypes,
  })
  const lookup = useQuery({
    queryKey: ['media', 'lookup', debounced, typeId],
    queryFn: () =>
      lookupMediaByIdentifier({ identifier: debounced, mediaTypeId: typeId }),
    enabled: Boolean(typeId) && debounced.length > 0,
  })
  const available = useQuery({
    queryKey: ['media', 'available-page', debounced, page, typeId],
    queryFn: () =>
      fetchAvailableMediaPage({
        search: debounced,
        page,
        mediaTypeId: typeId,
      }),
    enabled: Boolean(typeId),
  })
  const exact = lookup.data ?? null
  const checking = lookupLoading || lookup.isFetching
  return {
    trimmed,
    types: typesQuery.data ?? [],
    typesError: typesQuery.error,
    exact,
    checking,
    canCreate: canCreateMedia({ typeId, identifier: trimmed, checking, exact }),
    available,
  }
}

function useAssignFormState() {
  const [search, setSearch] = useState('')
  const [typeId, setTypeId] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<AvailableMediaOption | null>(null)
  const [confirmCreate, setConfirmCreate] = useState(false)
  const resetSelection = () => {
    setSelected(null)
    setPage(1)
    setConfirmCreate(false)
  }
  const changeSearch = (value: string) => {
    setSearch(value)
    resetSelection()
  }
  const changeType = (value: string) => {
    setTypeId(value)
    setSearch('')
    resetSelection()
  }
  const selectOption = (option: AvailableMediaOption) => {
    setSelected(option)
    setSearch(option.identifier ?? '')
    setConfirmCreate(false)
  }
  return {
    search,
    typeId,
    page,
    setPage,
    selected,
    confirmCreate,
    setConfirmCreate,
    changeSearch,
    changeType,
    selectOption,
  }
}

export function useAssignToPerson(personId: string, onClose: () => void) {
  const form = useAssignFormState()
  const queries = useMediaAssignQueries(form.search, form.typeId, form.page)
  const type = queries.types.find((item) => item.id === form.typeId)
  const exactOption =
    queries.trimmed &&
    !queries.checking &&
    isExactAvailable(queries.exact, form.typeId)
      ? toAvailableMediaOption(queries.exact)
      : null
  const selection = form.selected ?? exactOption
  const mutation = useAssignMutation(onClose)

  const submit = () => {
    if (selection) {
      mutation.mutate({ kind: 'assign', mediaId: selection.id, personId })
      return
    }
    if (!queries.canCreate || !form.typeId) return
    if (!form.confirmCreate) {
      form.setConfirmCreate(true)
      return
    }
    mutation.mutate({
      kind: 'create',
      mediaTypeId: form.typeId,
      identifier: queries.trimmed,
      personId,
    })
  }
  return {
    ...queries,
    ...form,
    type,
    selection,
    mutation,
    submit,
    label: assignActionLabel(
      selection !== null,
      queries.canCreate,
      form.confirmCreate,
    ),
  }
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { useDebouncedValue } from '@/lib/use-debounced-value'
import {
  assignMedia,
  createAndAssignMedia,
  createMedia,
  fetchAssignableMediaTypes,
  fetchAvailableMediaPage,
  lookupMediaByIdentifier,
  toAvailableMediaOption,
  updateMedia,
} from '../api/media-api'
import { canCreateMedia, isExactAvailable } from '../domain/assign-selection'
import type { Media } from '../schemas'

export type MediaDialogMode = 'create' | 'edit' | 'assign'

export type MediaDialogAction =
  | { kind: 'create'; mediaTypeId: string; identifier: string | null }
  | {
      kind: 'update'
      id: string
      mediaTypeId: string
      identifier: string | null
    }
  | { kind: 'assign'; mediaId: string; personId: string }
  | {
      kind: 'create-and-assign'
      mediaTypeId: string
      identifier: string
      personId: string
    }

const successMessages: Record<MediaDialogAction['kind'], string> = {
  create: 'Medio creado',
  update: 'Medio actualizado',
  assign: 'Medio asignado',
  'create-and-assign': 'Medio creado y asignado',
}

async function runDialogAction(action: MediaDialogAction) {
  if (action.kind === 'assign') {
    await assignMedia(action.mediaId, action.personId)
  } else if (action.kind === 'create-and-assign') {
    await createAndAssignMedia({
      mediaTypeId: action.mediaTypeId,
      identifier: action.identifier,
      personId: action.personId,
    })
  } else if (action.kind === 'update') {
    await updateMedia(action.id, {
      mediaTypeId: action.mediaTypeId,
      identifier: action.identifier,
    })
  } else {
    await createMedia({
      mediaTypeId: action.mediaTypeId,
      identifier: action.identifier,
    })
  }
  return action.kind
}

export function useMediaDialogMutation(onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: runDialogAction,
    onSuccess: async (kind) => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      if (kind === 'assign' || kind === 'create-and-assign') {
        await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      }
      toast.success(successMessages[kind])
      onClose()
    },
  })
}

function isLookupComplete(input: {
  trimmed: string
  typeId: string
  debounced: string
  isFetching: boolean
  isSuccess: boolean
}) {
  return Boolean(
    input.trimmed &&
    input.typeId &&
    input.debounced === input.trimmed &&
    !input.isFetching &&
    input.isSuccess,
  )
}

function resolveExactOption(input: {
  mode: MediaDialogMode
  exact: Media | null
  typeId: string
  trimmed: string
  checking: boolean
}) {
  if (input.mode !== 'assign' || !input.trimmed || input.checking) return null
  return isExactAvailable(input.exact, input.typeId)
    ? toAvailableMediaOption(input.exact)
    : null
}

function useMediaDialogTypes(mode: MediaDialogMode) {
  const query = useQuery({
    queryKey: ['media', 'assignable-types'],
    queryFn: fetchAssignableMediaTypes,
    enabled: mode === 'assign',
  })
  return { types: query.data ?? [], error: query.error }
}

function useMediaDialogLookup(input: {
  mode: MediaDialogMode
  typeId: string
  trimmed: string
  debounced: string
  item: Media | null
}) {
  const query = useQuery({
    queryKey: ['media', 'lookup', input.debounced, input.typeId],
    queryFn: () =>
      lookupMediaByIdentifier({
        identifier: input.debounced,
        mediaTypeId: input.typeId,
      }),
    enabled: Boolean(input.typeId) && input.debounced.length > 0,
  })
  const exact = query.data ?? null
  const duplicate = exact && exact.id !== input.item?.id ? exact : null
  const checking =
    input.trimmed.length > 0 &&
    (input.debounced !== input.trimmed || query.isFetching)
  const checked = isLookupComplete({
    trimmed: input.trimmed,
    typeId: input.typeId,
    debounced: input.debounced,
    isFetching: query.isFetching,
    isSuccess: query.isSuccess,
  })
  const exactOption = resolveExactOption({
    mode: input.mode,
    exact,
    typeId: input.typeId,
    trimmed: input.trimmed,
    checking,
  })
  return {
    exact,
    duplicate,
    checking,
    checked,
    exactOption,
    canCreate: canCreateMedia({
      typeId: input.typeId,
      identifier: input.trimmed,
      checking,
      exact,
    }),
  }
}

function useMediaDialogAvailable(
  mode: MediaDialogMode,
  typeId: string,
  search: string,
  page: number,
) {
  return useQuery({
    queryKey: ['media', 'available-page', search, page, typeId],
    queryFn: () =>
      fetchAvailableMediaPage({
        search,
        page,
        mediaTypeId: typeId,
      }),
    enabled: mode === 'assign' && Boolean(typeId),
  })
}

export function useMediaDialogData(input: {
  mode: MediaDialogMode
  typeId: string
  identifier: string
  page: number
  item: Media | null
}) {
  const trimmed = input.identifier.trim()
  const debounced = useDebouncedValue(trimmed, 300)
  const typeQueries = useMediaDialogTypes(input.mode)
  const lookup = useMediaDialogLookup({
    mode: input.mode,
    typeId: input.typeId,
    trimmed,
    debounced,
    item: input.item,
  })
  const available = useMediaDialogAvailable(
    input.mode,
    input.typeId,
    debounced,
    input.page,
  )
  return {
    trimmed,
    types: typeQueries.types,
    typesError: typeQueries.error,
    ...lookup,
    available,
  }
}

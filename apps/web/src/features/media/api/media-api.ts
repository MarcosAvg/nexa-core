import type { ActionOutcome } from '@/lib/action-result'
import {
  parseActionOutcome,
  parseCreatedTicket,
  type TicketCreated,
} from '@/lib/action-result'
import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import { appendList } from '@/lib/search-params'
import {
  assignmentHistoryResponseSchema,
  mediaCreateAndAssignResponseSchema,
  mediaLookupResponseSchema,
  mediaPageSchema,
  mediaSchema,
  mediaTypeSchema,
  mediaTypesResponseSchema,
  replaceMediaResultSchema,
  type AssignmentHistory,
  type Media,
  type MediaPage,
  type MediaSearch,
  type MediaType,
} from '../schemas'

export async function fetchMediaTypes(): Promise<MediaType[]> {
  const data = await apiFetch<unknown>('/api/media-types')
  return mediaTypesResponseSchema.parse(data).items
}

export async function fetchAssignableMediaTypes(): Promise<MediaType[]> {
  const data = await apiFetch<unknown>('/api/access-media/types')
  return mediaTypesResponseSchema.parse(data).items
}

export async function lookupMediaByIdentifier(input: {
  identifier: string
  mediaTypeId: string
}): Promise<Media | null> {
  const params = new URLSearchParams({
    identifier: input.identifier,
    mediaTypeId: input.mediaTypeId,
  })
  const data = await apiFetch<unknown>(
    `/api/access-media/lookup?${params.toString()}`,
  )
  return mediaLookupResponseSchema.parse(data).media
}

export async function createAndAssignMedia(input: {
  mediaTypeId: string
  identifier: string | null
  personId: string
}): Promise<Media> {
  const data = await apiFetch<unknown>('/api/access-media/create-and-assign', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return mediaCreateAndAssignResponseSchema.parse(data).media
}

type DescriptionInput = { description?: string }
export type MediaTypeInput = {
  name: string
  description?: string
  color: string
  buildingIds: string[]
  floorIds: string[]
  specialAccessIds: string[]
  requiresProgramming: boolean
  requiresResponsiva: boolean
  requiresIdentifier: boolean
}

export async function createMediaType(
  input: MediaTypeInput,
): Promise<MediaType> {
  const data = await apiFetch<unknown>('/api/media-types', {
    method: 'POST',
    body: JSON.stringify({
      ...input,
      description: input.description || null,
    }),
  })
  return mediaTypeSchema.parse(data)
}

export async function updateMediaType(
  id: string,
  input: DescriptionInput & MediaTypeInput & { isActive: boolean },
): Promise<MediaType> {
  const data = await apiFetch<unknown>(`/api/media-types/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      ...input,
      description: input.description || null,
    }),
  })
  return mediaTypeSchema.parse(data)
}

export async function deleteMediaType(id: string): Promise<void> {
  await apiFetch<void>(`/api/media-types/${id}`, { method: 'DELETE' })
}

export async function reorderMediaTypes(ids: string[]): Promise<void> {
  await apiFetch<void>('/api/media-types/order', {
    method: 'PATCH',
    body: JSON.stringify({ ids }),
  })
}

function filterParams(query: MediaSearch): URLSearchParams {
  const params = new URLSearchParams()
  appendList(params, 'status', query.status)
  appendList(params, 'mediaTypeId', query.mediaTypeId)
  appendList(params, 'buildingId', query.buildingId)
  if (query.search) params.set('search', query.search)
  appendList(params, 'organizationalUnitId', query.organizationalUnitId)
  return params
}

export async function fetchMediaList(query: MediaSearch): Promise<MediaPage> {
  const params = filterParams(query)
  params.set('page', String(query.page))
  params.set('pageSize', '20')
  const data = await apiFetch<unknown>(`/api/access-media?${params.toString()}`)
  return mediaPageSchema.parse(data)
}

export function downloadMediaExport(query: MediaSearch): Promise<Blob> {
  return apiFetchBlob(
    `/api/access-media/export?${filterParams(query).toString()}`,
  )
}

export type AvailableMediaOption = {
  id: string
  identifier: string | null
  label: string
  mediaTypeId: string
  mediaTypeName: string
  mediaTypeColor: string
  typeBuildingIds: string[]
  requiresProgramming: boolean
  requiresResponsiva: boolean
}

export type AvailableMediaPage = {
  items: AvailableMediaOption[]
  total: number
  page: number
  pageSize: number
}

export function toAvailableMediaOption(media: Media): AvailableMediaOption {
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

export async function fetchAvailableMediaPage(input: {
  search: string
  page: number
  mediaTypeId?: string
}): Promise<AvailableMediaPage> {
  const params = new URLSearchParams({
    status: 'available',
    page: String(input.page),
    pageSize: '10',
  })
  if (input.search.trim()) params.set('search', input.search.trim())
  if (input.mediaTypeId) params.set('mediaTypeId', input.mediaTypeId)
  const data = await apiFetch<unknown>(`/api/access-media?${params.toString()}`)
  const page = mediaPageSchema.parse(data)
  return {
    items: page.items.map(toAvailableMediaOption),
    total: page.total,
    page: page.page,
    pageSize: page.pageSize,
  }
}

export async function fetchMedia(id: string): Promise<Media> {
  const data = await apiFetch<unknown>(`/api/access-media/${id}`)
  return mediaSchema.parse(data)
}

export async function fetchMediaAssignments(
  id: string,
): Promise<AssignmentHistory[]> {
  const data = await apiFetch<unknown>(`/api/access-media/${id}/assignments`)
  return assignmentHistoryResponseSchema.parse(data).items
}

export type MediaPayload = {
  mediaTypeId: string
  identifier: string | null
}

export async function createMedia(input: MediaPayload): Promise<Media> {
  const data = await apiFetch<unknown>('/api/access-media', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return mediaSchema.parse(data)
}

export async function updateMedia(
  id: string,
  input: MediaPayload,
): Promise<Media> {
  const data = await apiFetch<unknown>(`/api/access-media/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return mediaSchema.parse(data)
}

export async function assignMedia(
  mediaId: string,
  personId: string,
): Promise<void> {
  await apiFetch<unknown>(`/api/access-media/${mediaId}/assignments`, {
    method: 'POST',
    body: JSON.stringify({ personId }),
  })
}

export type ReplaceMediaInput = {
  oldMediaId: string
  replacementMediaId?: string
  oldMediaAction?: 'return' | 'retire'
  reason?: 'damage' | 'loss'
  description?: string | null
}

export async function replacePersonMedia(
  personId: string,
  input: ReplaceMediaInput,
): Promise<
  ActionOutcome<{ oldAssignmentId: string; newAssignmentId: string }>
> {
  const data = await apiFetch<unknown>(
    `/api/personnel/${personId}/replace-media`,
    { method: 'POST', body: JSON.stringify(input) },
  )
  return parseActionOutcome(data, (value) =>
    replaceMediaResultSchema.parse(value),
  )
}

export async function requestMediaAssignment(
  personId: string,
  input: { mediaTypeId: string; description?: string },
): Promise<TicketCreated> {
  const data = await apiFetch<unknown>(
    `/api/personnel/${personId}/assignment-request`,
    {
      method: 'POST',
      body: JSON.stringify({
        mediaTypeId: input.mediaTypeId,
        description: input.description?.trim() || null,
      }),
    },
  )
  return parseCreatedTicket(data)
}

export async function reportMediaFailure(
  mediaId: string,
  description: string,
): Promise<TicketCreated> {
  const data = await apiFetch<unknown>(
    `/api/access-media/${mediaId}/failure-report`,
    {
      method: 'POST',
      body: JSON.stringify({ description: description.trim() || null }),
    },
  )
  return parseCreatedTicket(data)
}

export async function retireMedia(id: string): Promise<Media> {
  const data = await apiFetch<unknown>(`/api/access-media/${id}/retire`, {
    method: 'POST',
  })
  return mediaSchema.parse(data)
}

export async function reactivateMedia(id: string): Promise<Media> {
  const data = await apiFetch<unknown>(`/api/access-media/${id}/reactivate`, {
    method: 'POST',
  })
  return mediaSchema.parse(data)
}

export async function returnAssignment(assignmentId: string): Promise<void> {
  await apiFetch<unknown>(`/api/assignments/${assignmentId}/return`, {
    method: 'POST',
  })
}

export async function programAssignment(assignmentId: string): Promise<void> {
  await apiFetch<unknown>(`/api/assignments/${assignmentId}/program`, {
    method: 'POST',
  })
}

export async function deliverAssignment(assignmentId: string): Promise<void> {
  await apiFetch<unknown>(`/api/assignments/${assignmentId}/deliver`, {
    method: 'POST',
  })
}

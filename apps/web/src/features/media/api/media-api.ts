import { apiFetch } from '@/lib/api-client'
import {
  assignmentHistoryResponseSchema,
  mediaPageSchema,
  mediaSchema,
  mediaTypeSchema,
  mediaTypesResponseSchema,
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

type DescriptionInput = { description?: string }

export async function createMediaType(input: {
  name: string
  description?: string
}): Promise<MediaType> {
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
  input: DescriptionInput & { name: string; isActive: boolean },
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

export async function fetchMediaList(query: MediaSearch): Promise<MediaPage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: '20',
  })
  if (query.status) params.set('status', query.status)
  if (query.mediaTypeId) params.set('mediaTypeId', query.mediaTypeId)
  if (query.buildingNodeId) params.set('buildingNodeId', query.buildingNodeId)
  const data = await apiFetch<unknown>(`/api/access-media?${params.toString()}`)
  return mediaPageSchema.parse(data)
}

export type AvailableMediaOption = { id: string; label: string }

export async function fetchAvailableMediaOptions(): Promise<
  AvailableMediaOption[]
> {
  // shortcut: hasta 100 medios disponibles; agregar búsqueda paginada si crece el inventario.
  const data = await apiFetch<unknown>(
    '/api/access-media?status=available&page=1&pageSize=100',
  )
  return mediaPageSchema.parse(data).items.map((media) => ({
    id: media.id,
    label: `${media.identifier ?? 'Sin folio'} · ${media.mediaTypeName}`,
  }))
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
  notes: string | null
}

export async function createMedia(
  input: MediaPayload & { permissionNodeIds: string[] },
): Promise<Media> {
  const data = await apiFetch<unknown>('/api/access-media', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return mediaSchema.parse(data)
}

export async function updateMedia(
  id: string,
  input: MediaPayload & { permissionNodeIds: string[] },
): Promise<Media> {
  const data = await apiFetch<unknown>(`/api/access-media/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return mediaSchema.parse(data)
}

export async function replaceMediaPermissions(
  id: string,
  permissionNodeIds: string[],
): Promise<Media> {
  const data = await apiFetch<unknown>(`/api/access-media/${id}/permissions`, {
    method: 'PUT',
    body: JSON.stringify({ permissionNodeIds }),
  })
  return mediaSchema.parse(data)
}

export async function retireMedia(id: string): Promise<Media> {
  const data = await apiFetch<unknown>(`/api/access-media/${id}/retire`, {
    method: 'POST',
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

export async function returnAssignment(assignmentId: string): Promise<void> {
  await apiFetch<unknown>(`/api/assignments/${assignmentId}/return`, {
    method: 'POST',
  })
}

import { apiFetch } from '@/lib/api-client'
import {
  mediaTypeSchema,
  mediaTypesResponseSchema,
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

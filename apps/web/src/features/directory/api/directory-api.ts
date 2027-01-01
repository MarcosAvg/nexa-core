import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import { appendList } from '@/lib/search-params'

import {
  directoryContactPageSchema,
  directoryContactSchema,
  directoryEmailsResponseSchema,
  type DirectoryContact,
  type DirectoryPage,
  type DirectorySearch,
} from '../schemas'

type DirectoryFilters = Pick<
  DirectorySearch,
  'search' | 'organizationalUnitId' | 'buildingId'
>

export function directoryFilterParams(
  query: DirectoryFilters,
): URLSearchParams {
  const params = new URLSearchParams()
  if (query.search) params.set('search', query.search)
  appendList(params, 'organizationalUnitId', query.organizationalUnitId)
  appendList(params, 'buildingId', query.buildingId)
  return params
}

export async function fetchDirectoryContacts(
  query: DirectorySearch,
): Promise<DirectoryPage> {
  const params = directoryFilterParams(query)
  params.set('page', String(query.page))
  params.set('pageSize', '20')
  const data = await apiFetch<unknown>(
    `/api/directory-contacts?${params.toString()}`,
  )
  return directoryContactPageSchema.parse(data)
}

export async function fetchDirectoryEmails(
  query: DirectoryFilters,
): Promise<string[]> {
  const data = await apiFetch<unknown>(
    `/api/directory-contacts/emails?${directoryFilterParams(query).toString()}`,
  )
  return directoryEmailsResponseSchema.parse(data).emails
}

export function downloadDirectoryExport(
  query: DirectoryFilters,
): Promise<Blob> {
  return apiFetchBlob(
    `/api/directory-contacts/export?${directoryFilterParams(query).toString()}`,
  )
}

export async function addDirectoryContact(
  personId: string,
): Promise<DirectoryContact> {
  const data = await apiFetch<unknown>('/api/directory-contacts', {
    method: 'POST',
    body: JSON.stringify({ personId }),
  })
  return directoryContactSchema.parse(data)
}

export async function removeDirectoryContact(personId: string): Promise<void> {
  await apiFetch<void>(`/api/directory-contacts/${personId}`, {
    method: 'DELETE',
  })
}

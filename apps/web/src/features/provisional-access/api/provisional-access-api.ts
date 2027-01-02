import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import { appendList } from '@/lib/search-params'

import {
  lookupPersonSchema,
  provisionalEntryPageSchema,
  provisionalEntrySchema,
  provisionalMetricsSchema,
  provisionalOptionsSchema,
  provisionalReasonSchema,
  temporaryPassSchema,
  visitVerificationResultSchema,
  type LookupPerson,
  type ProvisionalEntry,
  type ProvisionalEntryPage,
  type ProvisionalMetrics,
  type ProvisionalOptions,
  type ProvisionalReason,
  type ProvisionalSearch,
  type TemporaryPass,
  type VisitVerificationResult,
} from '../schemas'

function listParams(
  query: Partial<ProvisionalSearch>,
  includePaging = false,
): URLSearchParams {
  const params = new URLSearchParams()
  if (includePaging) {
    params.set('page', String(query.page ?? 1))
    params.set('pageSize', '20')
  }
  const scalars: Array<[string, string | undefined]> = [
    ['from', query.from],
    ['to', query.to],
    ['search', query.search],
    ['personId', query.personId],
  ]
  for (const [key, value] of scalars) {
    if (value) params.set(key, value)
  }
  appendList(params, 'buildingId', query.buildingId ?? [])
  appendList(params, 'reasonId', query.reasonId ?? [])
  appendList(params, 'status', query.status ?? [])
  appendList(params, 'organizationalUnitId', query.organizationalUnitId ?? [])
  return params
}

export async function fetchProvisionalOptions(): Promise<ProvisionalOptions> {
  const data = await apiFetch<unknown>('/api/provisional-access/options')
  return provisionalOptionsSchema.parse(data)
}

export async function fetchProvisionalEntries(
  query: ProvisionalSearch,
): Promise<ProvisionalEntryPage> {
  const data = await apiFetch<unknown>(
    `/api/provisional-access/entries?${listParams(query, true).toString()}`,
  )
  return provisionalEntryPageSchema.parse(data)
}

export async function fetchProvisionalMetrics(
  query: ProvisionalSearch,
): Promise<ProvisionalMetrics> {
  const data = await apiFetch<unknown>(
    `/api/provisional-access/metrics?${listParams(query).toString()}`,
  )
  return provisionalMetricsSchema.parse(data)
}

export function downloadProvisionalExport(
  query: ProvisionalSearch,
  options: { group?: 'unit'; format?: 'zip' } = {},
): Promise<Blob> {
  const params = listParams(query)
  if (options.group) params.set('group', options.group)
  if (options.format) params.set('format', options.format)
  return apiFetchBlob(
    `/api/provisional-access/entries/export?${params.toString()}`,
  )
}

type ExternalPersonInput = {
  firstName: string
  lastName: string
  employeeNumber: string | null
  organizationalUnitId: string
}

export type CreateProvisionalEntryInput = {
  personId?: string
  external?: ExternalPersonInput
  buildingId: string
  floorId: string
  reasonId: string
  comments: string | null
}

export async function createProvisionalEntry(
  input: CreateProvisionalEntryInput,
): Promise<ProvisionalEntry> {
  const data = await apiFetch<unknown>('/api/provisional-access/entries', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return provisionalEntrySchema.parse(data)
}

export type UpdateProvisionalEntryInput = {
  reasonId?: string
  comments?: string | null
  buildingId?: string
  floorId?: string
  external?: ExternalPersonInput
}

export async function updateProvisionalEntry(
  id: string,
  input: UpdateProvisionalEntryInput,
): Promise<ProvisionalEntry> {
  const data = await apiFetch<unknown>(
    `/api/provisional-access/entries/${id}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  )
  return provisionalEntrySchema.parse(data)
}

export async function deleteProvisionalEntry(id: string): Promise<void> {
  await apiFetch<void>(`/api/provisional-access/entries/${id}`, {
    method: 'DELETE',
  })
}

export async function lookupProvisionalPersons(
  search: string,
): Promise<LookupPerson[]> {
  const params = new URLSearchParams({ search })
  const data = await apiFetch<unknown>(
    `/api/provisional-access/persons?${params.toString()}`,
  )
  return lookupPersonSchema.array().parse((data as { items: unknown[] }).items)
}

export async function fetchProvisionalReasons(): Promise<ProvisionalReason[]> {
  const data = await apiFetch<unknown>('/api/provisional-access/reasons')
  return provisionalReasonSchema
    .array()
    .parse((data as { items: unknown[] }).items)
}

export async function createProvisionalReason(
  name: string,
): Promise<ProvisionalReason> {
  const data = await apiFetch<unknown>('/api/provisional-access/reasons', {
    method: 'POST',
    body: JSON.stringify({ name }),
  })
  return provisionalReasonSchema.parse(data)
}

export async function updateProvisionalReason(
  id: string,
  input: { name?: string; isActive?: boolean },
): Promise<ProvisionalReason> {
  const data = await apiFetch<unknown>(
    `/api/provisional-access/reasons/${id}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  )
  return provisionalReasonSchema.parse(data)
}

export async function deleteProvisionalReason(id: string): Promise<void> {
  await apiFetch<void>(`/api/provisional-access/reasons/${id}`, {
    method: 'DELETE',
  })
}

export async function fetchTemporaryPasses(): Promise<TemporaryPass[]> {
  const data = await apiFetch<unknown>('/api/provisional-access/passes')
  return temporaryPassSchema.array().parse((data as { items: unknown[] }).items)
}

export async function fetchPersonPasses(
  personId: string,
): Promise<TemporaryPass[]> {
  const data = await apiFetch<unknown>(
    `/api/provisional-access/passes/person/${personId}`,
  )
  return temporaryPassSchema.array().parse((data as { items: unknown[] }).items)
}

export async function createTemporaryPass(input: {
  personId: string
  mediaTypeId: string
  reasonId: string
}): Promise<TemporaryPass> {
  const data = await apiFetch<unknown>('/api/provisional-access/passes', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return temporaryPassSchema.parse(data)
}

export async function revokeTemporaryPass(id: string): Promise<void> {
  await apiFetch<void>(`/api/provisional-access/passes/${id}`, {
    method: 'DELETE',
  })
}

export async function savePersonEmail(
  personId: string,
  email: string,
): Promise<string> {
  const data = await apiFetch<{ id: string; email: string }>(
    `/api/personnel/${personId}/email`,
    { method: 'PATCH', body: JSON.stringify({ email }) },
  )
  return data.email
}

export async function scanTemporaryPass(input: {
  token: string
  buildingId: string
  floorId: string
}): Promise<ProvisionalEntry> {
  const data = await apiFetch<unknown>('/api/provisional-access/passes/scan', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return provisionalEntrySchema.parse(data)
}

export async function verifyExternalVisit(
  folio: string,
): Promise<VisitVerificationResult> {
  const data = await apiFetch<unknown>(
    '/api/provisional-access/visits/verify',
    { method: 'POST', body: JSON.stringify({ folio }) },
  )
  return visitVerificationResultSchema.parse(data)
}

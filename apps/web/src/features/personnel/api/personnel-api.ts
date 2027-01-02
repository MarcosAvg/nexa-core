import type { ActionOutcome } from '@/lib/action-result'
import { parseActionOutcome } from '@/lib/action-result'
import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import { appendList } from '@/lib/search-params'
import {
  personAccessOptionsSchema,
  personMediaResponseSchema,
  personnelCandidatesSchema,
  personnelPageSchema,
  personnelSchema,
  type DuplicateCandidate,
  type PersonAccessPayload,
  type PersonMedia,
  type Personnel,
  type PersonnelFormValues,
  type PersonnelPage,
  type PersonnelSearch,
} from '../schemas'

function filterParams(query: PersonnelSearch): URLSearchParams {
  const params = new URLSearchParams()
  if (query.search) params.set('search', query.search)
  appendList(params, 'administrativeStatus', query.administrativeStatus)
  appendList(params, 'accessSituation', query.accessSituation)
  appendList(params, 'inProcess', query.inProcess)
  appendList(params, 'organizationalUnitId', query.organizationalUnitId)
  appendList(params, 'buildingId', query.buildingId)
  appendList(params, 'baseFloorId', query.baseFloorId)
  appendList(params, 'mediaTypeId', query.mediaTypeId)
  return params
}

export async function fetchPersonnel(
  query: PersonnelSearch,
): Promise<PersonnelPage> {
  const params = filterParams(query)
  params.set('page', String(query.page))
  params.set('pageSize', '20')
  const data = await apiFetch<unknown>(`/api/personnel?${params.toString()}`)
  return personnelPageSchema.parse(data)
}

export function downloadPersonnelExport(
  query: PersonnelSearch,
  options: {
    group?: 'unit'
    format?: 'zip'
    mediaTypeIds?: string[]
  } = {},
): Promise<Blob> {
  const params = filterParams(query)
  if (options.group) params.set('group', options.group)
  if (options.format) params.set('format', options.format)
  appendList(params, 'exportMediaTypeId', options.mediaTypeIds ?? [])
  return apiFetchBlob(`/api/personnel/export?${params.toString()}`)
}

export async function fetchDuplicateCandidates(
  firstName: string,
  lastName: string,
): Promise<DuplicateCandidate[]> {
  const params = new URLSearchParams({
    firstName: firstName.trim(),
    lastName: lastName.trim(),
  })
  const data = await apiFetch<unknown>(
    `/api/personnel/duplicate-candidates?${params.toString()}`,
  )
  return personnelCandidatesSchema.parse(data).items
}

export async function fetchPerson(id: string): Promise<Personnel> {
  const data = await apiFetch<unknown>(`/api/personnel/${id}`)
  return personnelSchema.parse(data)
}

export async function fetchPersonMedia(id: string): Promise<PersonMedia[]> {
  const data = await apiFetch<unknown>(`/api/personnel/${id}/media`)
  return personMediaResponseSchema.parse(data).items
}

export type PersonnelPayload = {
  firstName: string
  lastName: string
  employeeNumber: string | null
  email: string | null
  phone: string | null
  organizationalUnitId: string
  areaTeam: string
  position: string
  buildingId: string
  baseFloorId: string
  scheduleStartTime: string
  scheduleEndTime: string
  scheduleId: string
  userId: string | null
  access?: PersonAccessPayload
}

export function formValuesToPayload(
  values: PersonnelFormValues,
  access?: PersonAccessPayload,
): PersonnelPayload {
  const payload: PersonnelPayload = {
    firstName: values.firstName,
    lastName: values.lastName,
    employeeNumber: values.employeeNumber || null,
    email: values.email.trim() || null,
    phone: values.phone.trim() || null,
    organizationalUnitId: values.organizationalUnitId,
    areaTeam: values.areaTeam,
    position: values.position,
    buildingId: values.buildingId,
    baseFloorId: values.baseFloorId,
    scheduleStartTime: values.scheduleStartTime,
    scheduleEndTime: values.scheduleEndTime,
    scheduleId: values.scheduleId,
    userId: values.userId || null,
  }
  return access ? { ...payload, access } : payload
}

function parsePersonnelOutcome(data: unknown): ActionOutcome<Personnel> {
  return parseActionOutcome(data, (value) => personnelSchema.parse(value))
}

export async function createPerson(
  payload: PersonnelPayload,
): Promise<ActionOutcome<Personnel>> {
  const data = await apiFetch<unknown>('/api/personnel', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return parsePersonnelOutcome(data)
}

export async function updatePerson(
  id: string,
  payload: PersonnelPayload,
): Promise<ActionOutcome<Personnel>> {
  const data = await apiFetch<unknown>(`/api/personnel/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  return parsePersonnelOutcome(data)
}

async function postAction(id: string, action: string, body?: unknown) {
  const data = await apiFetch<unknown>(`/api/personnel/${id}/${action}`, {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return personnelSchema.parse(data)
}

async function postOutcomeAction(
  id: string,
  action: string,
  body?: unknown,
): Promise<ActionOutcome<Personnel>> {
  const data = await apiFetch<unknown>(`/api/personnel/${id}/${action}`, {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return parsePersonnelOutcome(data)
}

export function blockPerson(id: string): Promise<ActionOutcome<Personnel>> {
  return postOutcomeAction(id, 'block')
}

export function unblockPerson(id: string): Promise<Personnel> {
  return postAction(id, 'unblock')
}

export function reactivatePerson(id: string): Promise<Personnel> {
  return postAction(id, 'reactivate')
}

export function terminatePerson(
  id: string,
  mediaAction: 'return' | 'retire',
): Promise<ActionOutcome<Personnel>> {
  return postOutcomeAction(id, 'terminate', { mediaAction })
}

export async function fetchPersonAccessOptions(): Promise<
  import('../schemas').PersonAccessOptions
> {
  const data = await apiFetch<unknown>('/api/personnel/access-options')
  return personAccessOptionsSchema.parse(data)
}

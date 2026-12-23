import type { ActionOutcome } from '@/lib/action-result'
import { parseActionOutcome } from '@/lib/action-result'
import { apiFetch } from '@/lib/api-client'
import {
  personAccessOptionsSchema,
  personMediaResponseSchema,
  personnelPageSchema,
  personnelSchema,
  type PersonMedia,
  type Personnel,
  type PersonnelFormValues,
  type PersonnelPage,
  type PersonnelSearch,
} from '../schemas'

export async function fetchPersonnel(
  query: PersonnelSearch,
): Promise<PersonnelPage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: '20',
  })
  if (query.search) params.set('search', query.search)
  if (query.administrativeStatus) {
    params.set('administrativeStatus', query.administrativeStatus)
  }
  if (query.accessSituation) {
    params.set('accessSituation', query.accessSituation)
  }
  if (query.inProcess) params.set('inProcess', query.inProcess)
  if (query.organizationalUnitId) {
    params.set('organizationalUnitId', query.organizationalUnitId)
  }
  if (query.buildingId) params.set('buildingId', query.buildingId)
  const data = await apiFetch<unknown>(`/api/personnel?${params.toString()}`)
  return personnelPageSchema.parse(data)
}

export async function fetchDuplicateCandidates(
  lastName: string,
): Promise<Personnel[]> {
  const params = new URLSearchParams({
    page: '1',
    pageSize: '20',
    search: lastName.trim(),
  })
  const data = await apiFetch<unknown>(`/api/personnel?${params.toString()}`)
  return personnelPageSchema.parse(data).items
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
  organizationalUnitId: string
  areaTeam: string
  position: string
  buildingId: string
  baseFloorId: string
  scheduleStartTime: string
  scheduleEndTime: string
  scheduleId: string
  userId: string | null
}

export function formValuesToPayload(
  values: PersonnelFormValues,
): PersonnelPayload {
  return {
    firstName: values.firstName,
    lastName: values.lastName,
    employeeNumber: values.employeeNumber || null,
    email: values.email.trim() || null,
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

export async function replacePersonAccess(
  id: string,
  input: {
    floorAccess: Array<{ mediaTypeId: string; floorIds: string[] }>
    specialAccessIds: string[]
  },
): Promise<ActionOutcome<Personnel>> {
  const data = await apiFetch<unknown>(`/api/personnel/${id}/access`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
  return parsePersonnelOutcome(data)
}

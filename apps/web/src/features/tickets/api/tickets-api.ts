import { z } from 'zod'

import {
  personMediaSchema,
  personnelSchema,
  type PersonAccessPayload,
  type Personnel,
} from '@/features/personnel'
import { apiFetch } from '@/lib/api-client'
import { appendList } from '@/lib/search-params'
import {
  ticketCommentSchema,
  ticketDetailSchema,
  ticketMediaOptionsSchema,
  ticketOptionsSchema,
  ticketPageSchema,
  type TicketComment,
  type TicketDetail,
  type TicketMediaOptions,
  type TicketOptions,
  type TicketPage,
  type TicketSearch,
} from '../schemas'

export async function fetchTickets(query: TicketSearch): Promise<TicketPage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: '20',
  })
  appendList(params, 'status', query.status)
  appendList(params, 'type', query.type)
  if (query.attending) params.set('attending', query.attending)
  if (query.requested) params.set('requested', query.requested)
  if (query.search) params.set('search', query.search)
  appendList(params, 'organizationalUnitId', query.organizationalUnitId)
  appendList(params, 'buildingId', query.buildingId)
  appendList(params, 'baseFloorId', query.baseFloorId)
  const data = await apiFetch<unknown>(`/api/tickets?${params.toString()}`)
  return ticketPageSchema.parse(data)
}

export async function fetchTicket(id: string): Promise<TicketDetail> {
  const data = await apiFetch<unknown>(`/api/tickets/${id}`)
  return ticketDetailSchema.parse(data)
}

export async function fetchTicketOptions(): Promise<TicketOptions> {
  const data = await apiFetch<unknown>('/api/tickets/options')
  return ticketOptionsSchema.parse(data)
}

export async function fetchTicketMediaOptions(
  id: string,
  mediaTypeId: string,
): Promise<TicketMediaOptions> {
  const params = new URLSearchParams({ mediaTypeId })
  const data = await apiFetch<unknown>(
    `/api/tickets/${id}/media-options?${params.toString()}`,
  )
  return ticketMediaOptionsSchema.parse(data)
}

const ticketResolveTargetMediaSchema = z.object({
  id: z.string(),
  identifier: z.string().nullable(),
  mediaTypeId: z.string(),
  mediaTypeName: z.string(),
  mediaTypeColor: z.string(),
  status: z.string(),
})

const resolveContextSchema = z.object({
  person: personnelSchema.nullable(),
  media: z.array(personMediaSchema),
  targetMedia: ticketResolveTargetMediaSchema.nullable(),
})

export type TicketResolveContext = z.infer<typeof resolveContextSchema>

async function fetchResolveContext(id: string): Promise<TicketResolveContext> {
  const data = await apiFetch<unknown>(`/api/tickets/${id}/resolve-context`)
  return resolveContextSchema.parse(data)
}

export async function fetchTicketResolveContext(
  id: string,
): Promise<Personnel | null> {
  return (await fetchResolveContext(id)).person
}

export async function fetchTicketResolveMediaContext(
  id: string,
): Promise<TicketResolveContext> {
  return fetchResolveContext(id)
}

async function postTransition(
  id: string,
  action: string,
  body?: unknown,
): Promise<TicketDetail> {
  const data = await apiFetch<unknown>(`/api/tickets/${id}/${action}`, {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return ticketDetailSchema.parse(data)
}

export function startTicket(id: string): Promise<TicketDetail> {
  return postTransition(id, 'start')
}

export function resumeTicket(id: string): Promise<TicketDetail> {
  return postTransition(id, 'resume')
}

export function cancelTicket(id: string): Promise<TicketDetail> {
  return postTransition(id, 'cancel')
}

export function pauseTicket(id: string, reason: string): Promise<TicketDetail> {
  return postTransition(id, 'pause', { reason })
}

export function rejectTicket(
  id: string,
  reason: string,
): Promise<TicketDetail> {
  return postTransition(id, 'reject', { reason })
}

export type TicketMediaAssignment = {
  mediaTypeId: string
  mediaId?: string
  newMediaIdentifier?: string
}

export type ResolveTicketPayload = {
  outcome?: 'repaired' | 'no_change' | 'replaced'
  note?: string
  access?: PersonAccessPayload
  mediaAction?: 'return' | 'retire'
  oldMediaId?: string
  oldMediaAction?: 'return' | 'retire'
  replacementMediaId?: string
  mediaId?: string
  newMediaIdentifier?: string
  mediaAssignments?: TicketMediaAssignment[]
  changes?: Record<string, unknown>
}

export function resolveTicket(
  id: string,
  input: ResolveTicketPayload,
): Promise<TicketDetail> {
  return postTransition(id, 'resolve', input)
}

export async function addTicketComment(
  id: string,
  body: string,
): Promise<TicketComment> {
  const data = await apiFetch<unknown>(`/api/tickets/${id}/comments`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  })
  return ticketCommentSchema.parse(data)
}

import { z } from 'zod'

import {
  personMediaSchema,
  personnelSchema,
  type Personnel,
} from '@/features/personnel'
import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import {
  ticketAttachmentSchema,
  ticketCommentSchema,
  ticketDetailSchema,
  ticketOptionsSchema,
  ticketPageSchema,
  type TicketAttachment,
  type TicketComment,
  type TicketDetail,
  type TicketOptions,
  type TicketPage,
  type TicketSearch,
} from '../schemas'

export async function fetchTickets(query: TicketSearch): Promise<TicketPage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: '20',
  })
  if (query.status) params.set('status', query.status)
  if (query.type) params.set('type', query.type)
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

export type TicketCreatePayload = {
  type: string
  targetPersonId?: string | null
  targetMediaId?: string | null
  description?: string | null
  requestData?: Record<string, unknown>
}

export async function createTicket(
  input: TicketCreatePayload,
): Promise<TicketDetail> {
  const data = await apiFetch<unknown>('/api/tickets', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return ticketDetailSchema.parse(data)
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

export type ResolveTicketPayload = {
  outcome: string
  mediaAction?: 'return' | 'retire'
  oldMediaId?: string
  oldMediaAction?: 'return' | 'retire'
  replacementMediaId?: string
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

export async function addTicketAttachment(
  id: string,
  input: { fileName: string; mimeType: string; contentBase64: string },
): Promise<TicketAttachment> {
  const data = await apiFetch<unknown>(`/api/tickets/${id}/attachments`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return ticketAttachmentSchema.parse(data)
}

export function downloadTicketAttachment(id: string): Promise<Blob> {
  return apiFetchBlob(`/api/ticket-attachments/${id}/file`)
}

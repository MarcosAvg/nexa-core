import { z } from 'zod'

import { apiFetch } from '@/lib/api-client'
import { appendList } from '@/lib/search-params'
import {
  auditOptionsSchema,
  auditPageSchema,
  type AuditOptions,
  type AuditPage,
  type AuditSearch,
} from '../schemas'

export async function fetchAuditEvents(query: AuditSearch): Promise<AuditPage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: '20',
  })
  if (query.q) params.set('q', query.q)
  appendList(params, 'entityType', query.entityType)
  if (query.entityId) params.set('entityId', query.entityId)
  appendList(params, 'actorId', query.actorId)
  appendList(params, 'action', query.action)
  appendList(params, 'hasTicket', query.hasTicket)
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  const data = await apiFetch<unknown>(`/api/audit-events?${params.toString()}`)
  return auditPageSchema.parse(data)
}

export async function fetchAuditOptions(): Promise<AuditOptions> {
  const data = await apiFetch<unknown>('/api/audit-events/options')
  return auditOptionsSchema.parse(data)
}

export async function purgeAuditEvents(cutoffAt: string): Promise<number> {
  const data = await apiFetch<unknown>('/api/audit-events/purge', {
    method: 'POST',
    body: JSON.stringify({ cutoffAt }),
  })
  return z.object({ deletedCount: z.number() }).parse(data).deletedCount
}

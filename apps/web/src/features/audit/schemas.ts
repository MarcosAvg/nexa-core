import { z } from 'zod'

import { csvListParam } from '@/lib/search-params'

const auditEventSchema = z.object({
  id: z.number(),
  actorId: z.string(),
  actorName: z.string().nullable(),
  actorEmail: z.string().nullable(),
  entityType: z.string(),
  entityId: z.string(),
  entityLabel: z.string().nullable(),
  action: z.string(),
  data: z.record(z.string(), z.unknown()),
  ticketId: z.string().nullable(),
  inventoryActionId: z.string().nullable(),
  createdAt: z.string(),
})

export const auditPageSchema = z.object({
  items: z.array(auditEventSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

export const auditOptionsSchema = z.object({
  actors: z.array(
    z.object({
      id: z.string(),
      fullName: z.string(),
      email: z.string(),
    }),
  ),
  entityTypes: z.array(z.string()),
  actions: z.array(z.string()),
})

export const auditSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  q: z.string().trim().max(120).catch('').default(''),
  entityType: csvListParam(z.string()),
  entityId: z.string().trim().max(120).catch('').default(''),
  actorId: csvListParam(z.string()),
  action: csvListParam(z.string()),
  hasTicket: csvListParam(z.enum(['true', 'false'])),
  from: z.string().trim().max(40).catch('').default(''),
  to: z.string().trim().max(40).catch('').default(''),
})

export type AuditEvent = z.infer<typeof auditEventSchema>
export type AuditPage = z.infer<typeof auditPageSchema>
export type AuditOptions = z.infer<typeof auditOptionsSchema>
export type AuditSearch = z.infer<typeof auditSearchSchema>

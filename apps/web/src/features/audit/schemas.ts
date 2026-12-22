import { z } from 'zod'

const auditEventSchema = z.object({
  id: z.number(),
  actorId: z.string(),
  entityType: z.string(),
  entityId: z.string(),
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

export const auditSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  entityType: z.string().trim().max(120).catch('').default(''),
  entityId: z.string().trim().max(120).catch('').default(''),
  actorId: z.string().trim().max(120).catch('').default(''),
  from: z.string().trim().max(40).catch('').default(''),
  to: z.string().trim().max(40).catch('').default(''),
})

export type AuditEvent = z.infer<typeof auditEventSchema>
export type AuditPage = z.infer<typeof auditPageSchema>
export type AuditSearch = z.infer<typeof auditSearchSchema>

import { z } from 'zod'

import { paginationSchema } from '../http/pagination.js'
import { csvList } from '../http/query.js'
import {
  personAccessUpdateSchema,
  personnelCreateSchema,
  personnelUpdateSchema,
} from '../personnel/schemas.js'

const ticketTypeSchema = z.enum([
  'creation',
  'modification',
  'termination',
  'block',
  'failure_report',
  'replacement',
  'assignment',
])

export const ticketListQuerySchema = paginationSchema.extend({
  status: csvList(
    z.enum([
      'open',
      'in_progress',
      'paused',
      'resolved',
      'rejected',
      'cancelled',
    ]),
  ),
  type: csvList(ticketTypeSchema),
  attending: z.enum(['me']).optional(),
  requested: z.enum(['me']).optional(),
  search: z.string().trim().max(120).optional(),
  organizationalUnitId: csvList(z.string().uuid()),
  buildingId: csvList(z.string().uuid()),
  baseFloorId: csvList(z.string().uuid()),
})

export const ticketMediaOptionsQuerySchema = z.object({
  mediaTypeId: z.string().uuid(),
})

export const pauseSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
})

export const rejectSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
})

const ticketOutcomeSchema = z.enum([
  'created',
  'updated',
  'blocked',
  'terminated',
  'repaired',
  'no_change',
  'replaced',
  'assigned',
])

export type TicketOutcome = z.infer<typeof ticketOutcomeSchema>

const creationMediaAssignmentSchema = z
  .object({
    mediaTypeId: z.string().uuid(),
    mediaId: z.string().uuid().optional(),
    newMediaIdentifier: z.string().trim().max(200).optional(),
  })
  .strict()

export const resolveSchema = z.object({
  outcome: ticketOutcomeSchema.optional(),
  note: z.string().trim().min(1).max(1000).optional(),
  access: personAccessUpdateSchema.optional(),
  mediaAction: z.enum(['return', 'retire']).optional(),
  oldMediaId: z.string().uuid().optional(),
  oldMediaAction: z.enum(['return', 'retire']).optional(),
  replacementMediaId: z.string().uuid().optional(),
  mediaId: z.string().uuid().optional(),
  newMediaIdentifier: z.string().trim().max(200).optional(),
  mediaAssignments: z.array(creationMediaAssignmentSchema).max(100).optional(),
  changes: z.record(z.string(), z.unknown()).optional(),
})

export const commentSchema = z.object({
  body: z.string().trim().min(1).max(4000),
})

export function parseAccessPayload(data: unknown) {
  if (typeof data !== 'object' || data === null) return null
  const parsed = personAccessUpdateSchema.safeParse(
    (data as { access?: unknown }).access,
  )
  return parsed.success ? parsed.data : null
}

const replacementReasonSchema = z.enum(['damage', 'loss'])

const ticketRequestSchemas = {
  creation: personnelCreateSchema.strict(),
  modification: personnelUpdateSchema.strict(),
  block: z.object({}).strict(),
  termination: z
    .object({ mediaAction: z.enum(['return', 'retire']).optional() })
    .strict(),
  replacement: z
    .object({
      oldMediaId: z.string().uuid(),
      replacementMediaId: z.string().uuid().optional(),
      oldMediaAction: z.enum(['return', 'retire']).optional(),
      reason: replacementReasonSchema.optional(),
    })
    .strict(),
  failure_report: z.object({}).strict(),
  assignment: z.object({ mediaTypeId: z.string().uuid() }).strict(),
} satisfies Record<z.infer<typeof ticketTypeSchema>, z.ZodType>

export function parseTicketRequestData(
  type: z.infer<typeof ticketTypeSchema>,
  data: Record<string, unknown> | undefined,
): Record<string, unknown> {
  return ticketRequestSchemas[type].parse(data ?? {}) as Record<string, unknown>
}

export type TicketCreateInput = {
  type: z.infer<typeof ticketTypeSchema>
  targetPersonId?: string | null
  targetMediaId?: string | null
  description?: string | null
  requestData?: Record<string, unknown>
  requesterId?: string
}
export type TicketListQuery = z.infer<typeof ticketListQuerySchema>
export type ResolveTicketInput = z.infer<typeof resolveSchema>

import { z } from 'zod'

import { TICKET_STATUSES, TICKET_TYPES } from './domain/ticket-rules'

const ticketTypeSchema = z.enum(TICKET_TYPES)
const ticketStatusSchema = z.enum(TICKET_STATUSES)
const uuid = z.string().uuid('Selecciona una opción')

const ticketSchema = z.object({
  id: z.string(),
  type: ticketTypeSchema,
  status: ticketStatusSchema,
  requesterId: z.string(),
  requesterName: z.string(),
  targetName: z.string().nullable(),
  targetPersonId: z.string().nullable(),
  targetMediaId: z.string().nullable(),
  description: z.string().nullable(),
  requestData: z.record(z.string(), z.unknown()),
  resolutionData: z.record(z.string(), z.unknown()),
  attendingById: z.string().nullable(),
  attendingByName: z.string().nullable(),
  resolutionOutcome: z.string().nullable(),
  pauseReason: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const ticketPageSchema = z.object({
  items: z.array(ticketSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

export const ticketCommentSchema = z.object({
  id: z.string(),
  ticketId: z.string(),
  authorId: z.string(),
  body: z.string(),
  createdAt: z.string(),
})

const ticketTimelineEventSchema = z.object({
  id: z.number(),
  action: z.string(),
  actorId: z.string(),
  actorName: z.string(),
  entityType: z.string(),
  data: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
})

export const ticketDetailSchema = ticketSchema.extend({
  comments: z.array(ticketCommentSchema),
  timeline: z.array(ticketTimelineEventSchema),
  warnings: z.array(z.string()),
  attendingOwnerEligible: z.boolean(),
})

export const ticketMetricsSchema = z.object({
  total: z.number(),
  byStatus: z.record(z.string(), z.number()),
  byType: z.record(z.string(), z.number()),
  avgResolutionSeconds: z.number().nullable(),
  avgActiveAgeSeconds: z.number().nullable(),
})

export const ticketSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  status: z
    .enum(['', ...TICKET_STATUSES])
    .catch('')
    .default(''),
  type: z
    .enum(['', ...TICKET_TYPES])
    .catch('')
    .default(''),
  attending: z.enum(['', 'me']).catch('').default(''),
})

const resolveFormObject = z.object({
  outcome: z.enum(['repaired', 'no_change', 'replaced']).optional(),
  note: z.string().trim().max(1000).optional(),
  mediaAction: z.enum(['', 'return', 'retire']),
  oldMediaId: z.string().optional(),
  oldMediaAction: z.enum(['', 'return', 'retire']).optional(),
  replacementMediaId: z.string(),
})

type ResolveFormInput = z.infer<typeof resolveFormObject>

function addFailureIssues(values: ResolveFormInput, ctx: z.RefinementCtx) {
  if (!values.outcome) {
    ctx.addIssue({
      code: 'custom',
      path: ['outcome'],
      message: 'Selecciona el resultado de la falla',
    })
  }
  if (
    values.outcome === 'replaced' &&
    !uuid.safeParse(values.replacementMediaId).success
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['replacementMediaId'],
      message: 'Selecciona el medio de reemplazo',
    })
  }
  if (
    values.outcome &&
    values.outcome !== 'replaced' &&
    values.replacementMediaId
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['replacementMediaId'],
      message: 'Solo aplica cuando el medio se repone',
    })
  }
}

function addReplacementIssues(values: ResolveFormInput, ctx: z.RefinementCtx) {
  if (!uuid.safeParse(values.oldMediaId).success) {
    ctx.addIssue({
      code: 'custom',
      path: ['oldMediaId'],
      message: 'Selecciona el medio a reponer',
    })
  }
  if (!values.oldMediaAction) {
    ctx.addIssue({
      code: 'custom',
      path: ['oldMediaAction'],
      message: 'Indica el destino del medio anterior',
    })
  }
  if (!uuid.safeParse(values.replacementMediaId).success) {
    ctx.addIssue({
      code: 'custom',
      path: ['replacementMediaId'],
      message: 'Selecciona el medio de reemplazo',
    })
  }
}

function addGeneralIssues(
  type: string,
  values: ResolveFormInput,
  ctx: z.RefinementCtx,
) {
  if (type === 'failure_report') addFailureIssues(values, ctx)
  if (type === 'termination' && !values.mediaAction) {
    ctx.addIssue({
      code: 'custom',
      path: ['mediaAction'],
      message: 'Indica el destino de los medios',
    })
  }
  if (type === 'replacement') {
    addReplacementIssues(values, ctx)
  } else if (
    values.replacementMediaId &&
    !uuid.safeParse(values.replacementMediaId).success
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['replacementMediaId'],
      message: 'Selecciona un medio válido',
    })
  }
}

export const resolveFormSchema = (type: string) =>
  resolveFormObject.superRefine((values, ctx) =>
    addGeneralIssues(type, values, ctx),
  )

const ticketPersonOptionSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  administrativeStatus: z.string(),
})

const ticketMediaOptionSchema = z.object({
  id: z.string(),
  identifier: z.string().nullable(),
  mediaTypeId: z.string(),
  mediaTypeName: z.string(),
  mediaTypeColor: z.string(),
  status: z.string(),
})

const ticketAssignableMediaSchema = ticketMediaOptionSchema.extend({
  typeBuildingIds: z.array(z.string()),
  requiresProgramming: z.boolean(),
  requiresResponsiva: z.boolean(),
})

export const ticketMediaOptionsSchema = z.object({
  items: z.array(ticketAssignableMediaSchema),
})

const ticketLocationNodeSchema = z.object({
  id: z.string(),
  parentId: z.string().nullable(),
  nodeTypeId: z.string(),
  semanticKind: z.string(),
  name: z.string(),
  hasAccessControl: z.boolean(),
  isActive: z.boolean(),
})

const ticketOrgUnitSchema = z.object({
  id: z.string(),
  parentId: z.string().nullable(),
  name: z.string(),
  isActive: z.boolean(),
})

const ticketScheduleSchema = z.object({
  id: z.string(),
  name: z.string(),
  days: z.array(z.number()),
})

const ticketMediaTypeOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  isActive: z.boolean(),
  requiresProgramming: z.boolean(),
  requiresResponsiva: z.boolean(),
  requiresIdentifier: z.boolean(),
})

export const ticketOptionsSchema = z.object({
  people: z.array(ticketPersonOptionSchema),
  media: z.array(ticketMediaOptionSchema),
  locationNodes: z.array(ticketLocationNodeSchema),
  organizationalUnits: z.array(ticketOrgUnitSchema),
  schedules: z.array(ticketScheduleSchema),
  mediaTypes: z.array(ticketMediaTypeOptionSchema),
})

export type Ticket = z.infer<typeof ticketSchema>
export type TicketOptions = z.infer<typeof ticketOptionsSchema>
export type TicketMediaOptions = z.infer<typeof ticketMediaOptionsSchema>
export type TicketAssignableMedia = z.infer<typeof ticketAssignableMediaSchema>
export type TicketPage = z.infer<typeof ticketPageSchema>
export type TicketDetail = z.infer<typeof ticketDetailSchema>
export type TicketMetrics = z.infer<typeof ticketMetricsSchema>
export type TicketComment = z.infer<typeof ticketCommentSchema>
export type TicketTimelineEvent = z.infer<typeof ticketTimelineEventSchema>
export type TicketSearch = z.infer<typeof ticketSearchSchema>
export type ResolveFormValues = z.infer<ReturnType<typeof resolveFormSchema>>

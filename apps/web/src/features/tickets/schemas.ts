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

export const ticketAttachmentSchema = z.object({
  id: z.string(),
  ticketId: z.string(),
  mimeType: z.string(),
  byteSize: z.number(),
  uploadedBy: z.string(),
  createdAt: z.string(),
})

export const ticketDetailSchema = ticketSchema.extend({
  comments: z.array(ticketCommentSchema),
  attachments: z.array(ticketAttachmentSchema),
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
  create: z
    .enum(['', ...TICKET_TYPES])
    .catch('')
    .default(''),
  targetMediaId: z.string().catch('').default(''),
  targetPersonId: z.string().catch('').default(''),
  oldMediaId: z.string().catch('').default(''),
})

export const ticketCreateFormSchema = z
  .object({
    type: z.enum([
      'modification',
      'termination',
      'block',
      'failure_report',
      'replacement',
    ]),
    targetPersonId: z.string(),
    targetMediaId: z.string(),
    description: z.string().trim().max(4000),
  })
  .superRefine((values, ctx) => {
    if (['modification', 'replacement'].includes(values.type)) {
      if (!uuid.safeParse(values.targetPersonId).success) {
        ctx.addIssue({
          code: 'custom',
          path: ['targetPersonId'],
          message: 'Selecciona una persona',
        })
      }
      return
    }
    if (['termination', 'block'].includes(values.type)) {
      if (!uuid.safeParse(values.targetPersonId).success) {
        ctx.addIssue({
          code: 'custom',
          path: ['targetPersonId'],
          message: 'Selecciona una persona',
        })
      }
      return
    }
    if (!uuid.safeParse(values.targetMediaId).success) {
      ctx.addIssue({
        code: 'custom',
        path: ['targetMediaId'],
        message: 'Selecciona un medio',
      })
    }
  })

export const resolveFormSchema = (type: string) =>
  z
    .object({
      outcome: z.string().trim().min(1, 'Indica el resultado').max(200),
      mediaAction: z.enum(['', 'return', 'retire']),
      oldMediaId: z.string().optional(),
      oldMediaAction: z.enum(['', 'return', 'retire']).optional(),
      replacementMediaId: z.string(),
    })
    .superRefine((values, ctx) => {
      if (type === 'termination' && !values.mediaAction) {
        ctx.addIssue({
          code: 'custom',
          path: ['mediaAction'],
          message: 'Indica el destino de los medios',
        })
      }
      if (type === 'replacement') {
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
      }
      if (
        type === 'replacement' &&
        !uuid.safeParse(values.replacementMediaId).success
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['replacementMediaId'],
          message: 'Selecciona el medio de reemplazo',
        })
      }
      if (
        values.replacementMediaId &&
        !uuid.safeParse(values.replacementMediaId).success
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['replacementMediaId'],
          message: 'Selecciona un medio válido',
        })
      }
    })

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
  unitTypeId: z.string(),
  name: z.string(),
  isActive: z.boolean(),
})

const ticketScheduleSchema = z.object({
  id: z.string(),
  name: z.string(),
  days: z.array(z.number()),
})

export const ticketOptionsSchema = z.object({
  people: z.array(ticketPersonOptionSchema),
  media: z.array(ticketMediaOptionSchema),
  locationNodes: z.array(ticketLocationNodeSchema),
  organizationalUnits: z.array(ticketOrgUnitSchema),
  schedules: z.array(ticketScheduleSchema),
})

export type Ticket = z.infer<typeof ticketSchema>
export type TicketOptions = z.infer<typeof ticketOptionsSchema>
export type TicketPage = z.infer<typeof ticketPageSchema>
export type TicketDetail = z.infer<typeof ticketDetailSchema>
export type TicketComment = z.infer<typeof ticketCommentSchema>
export type TicketAttachment = z.infer<typeof ticketAttachmentSchema>
export type TicketSearch = z.infer<typeof ticketSearchSchema>
export type TicketCreateFormValues = z.infer<typeof ticketCreateFormSchema>
export type ResolveFormValues = z.infer<ReturnType<typeof resolveFormSchema>>

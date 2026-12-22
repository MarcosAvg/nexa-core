import { z } from 'zod'

import { paginationSchema } from '../http/pagination.js'

const isoDate = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Fecha inválida')

export const templateCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  content: z.string().trim().min(1).max(20_000),
})

export const templateUpdateSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  content: z.string().trim().min(1).max(20_000).optional(),
  isActive: z.boolean().optional(),
})

export const generatedResponsivaSchema = z.object({
  templateId: z.string().uuid(),
  content: z.record(z.string(), z.string().max(1000)),
  signaturePngBase64: z.string().min(1).max(2_000_000),
  signedAt: isoDate.optional(),
})

export const uploadedResponsivaSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentBase64: z.string().min(1).max(4_000_000),
  signedAt: isoDate.optional(),
})

export const signedDocumentsQuerySchema = paginationSchema.extend({
  personId: z.string().uuid().optional(),
  mediaId: z.string().uuid().optional(),
  assignmentId: z.string().uuid().optional(),
})

export type SignedDocumentsQuery = z.infer<typeof signedDocumentsQuerySchema>
export type TemplateCreateInput = z.infer<typeof templateCreateSchema>
export type TemplateUpdateInput = z.infer<typeof templateUpdateSchema>
export type GeneratedResponsivaInput = z.infer<typeof generatedResponsivaSchema>
export type UploadedResponsivaInput = z.infer<typeof uploadedResponsivaSchema>

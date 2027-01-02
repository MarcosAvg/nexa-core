import { z } from 'zod'

import { paginationSchema } from '../http/pagination.js'

const isoDate = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Fecha inválida')

const timezone = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat('es-MX', { timeZone: value })
      return true
    } catch {
      return false
    }
  }, 'Zona horaria inválida')

const responsivaContent = z.record(z.string(), z.string().max(1000))

export const templateCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  content: z.string().trim().min(1).max(20_000),
  mediaTypeId: z.string().uuid().nullable().optional(),
})

export const templateUpdateSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  content: z.string().trim().min(1).max(20_000).optional(),
  mediaTypeId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
})

export const instanceSettingsUpdateSchema = z.object({
  organizationName: z.string().trim().max(200).optional(),
  city: z.string().trim().max(200).optional(),
  replacementCost: z.string().trim().max(500).optional(),
  timezone: timezone.optional(),
  qrEmailSubject: z.string().trim().min(1).max(300).optional(),
  qrEmailBody: z.string().trim().min(1).max(10_000).optional(),
  responsivaEmailSubject: z.string().trim().min(1).max(300).optional(),
  responsivaEmailBody: z.string().trim().min(1).max(10_000).optional(),
  usageMediaTypeId: z.string().uuid().nullable().optional(),
  usageThreshold: z.number().int().min(0).max(10000).optional(),
})

export const generatedResponsivaSchema = z.object({
  templateId: z.string().uuid(),
  content: responsivaContent,
  signaturePngBase64: z.string().min(1).max(2_000_000),
  signedAt: isoDate.optional(),
})

export const previewResponsivaSchema = z.object({
  templateId: z.string().uuid(),
  content: responsivaContent.default({}),
  signedAt: isoDate.optional(),
})

export const uploadedResponsivaSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentBase64: z.string().min(1).max(4_000_000),
  signedAt: isoDate.optional(),
})

export const templateBackgroundSchema = z.object({
  imageBase64: z.string().min(1).max(2_000_000),
})

export const signedDocumentsQuerySchema = paginationSchema.extend({
  personId: z.string().uuid().optional(),
  mediaId: z.string().uuid().optional(),
  assignmentId: z.string().uuid().optional(),
})

export type SignedDocumentsQuery = z.infer<typeof signedDocumentsQuerySchema>
export type TemplateCreateInput = z.infer<typeof templateCreateSchema>
export type TemplateUpdateInput = z.infer<typeof templateUpdateSchema>
export type InstanceSettingsUpdateInput = z.infer<
  typeof instanceSettingsUpdateSchema
>
export type GeneratedResponsivaInput = z.infer<typeof generatedResponsivaSchema>
export type PreviewResponsivaInput = z.infer<typeof previewResponsivaSchema>
export type UploadedResponsivaInput = z.infer<typeof uploadedResponsivaSchema>

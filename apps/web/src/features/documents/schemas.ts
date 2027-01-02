import { z } from 'zod'

export const templateSchema = z.object({
  id: z.string(),
  name: z.string(),
  content: z.string(),
  version: z.number(),
  sortOrder: z.number().nullable().optional(),
  mediaTypeId: z.string().nullable(),
  isActive: z.boolean(),
  hasBackground: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const templatesResponseSchema = z.object({
  items: z.array(templateSchema),
})

export const instanceSettingsSchema = z.object({
  organizationName: z.string(),
  city: z.string(),
  replacementCost: z.string(),
  timezone: z.string(),
  qrEmailSubject: z.string(),
  qrEmailBody: z.string(),
  responsivaEmailSubject: z.string(),
  responsivaEmailBody: z.string(),
  usageMediaTypeId: z.string().nullable(),
  usageThreshold: z.number(),
})

const emailTemplateSchema = z.object({
  subject: z.string(),
  body: z.string(),
})

export const mailTemplateSettingsSchema = z.object({
  organizationName: z.string(),
  timezone: z.string(),
  qr: emailTemplateSchema,
  responsiva: emailTemplateSchema,
})
export type MailTemplateSettings = z.infer<typeof mailTemplateSettingsSchema>

export const responsivaResultSchema = z.object({
  id: z.string(),
  personId: z.string(),
  accessMediaId: z.string(),
  assignmentId: z.string(),
  kind: z.string(),
  fileName: z.string(),
  signedAt: z.string(),
  createdAt: z.string(),
})

const signedDocumentSchema = z.object({
  id: z.string(),
  personId: z.string(),
  personName: z.string(),
  personEmail: z.string().nullable(),
  employeeNumber: z.string().nullable(),
  organizationalUnitName: z.string(),
  mediaTypeName: z.string(),
  mediaIdentifier: z.string().nullable(),
  accessMediaId: z.string(),
  assignmentId: z.string(),
  kind: z.string(),
  templateId: z.string().nullable(),
  templateVersion: z.number().nullable(),
  content: z.record(z.string(), z.unknown()),
  fileName: z.string(),
  signedAt: z.string(),
  recordedBy: z.string(),
  createdAt: z.string(),
})

export const signedDocumentsPageSchema = z.object({
  items: z.array(signedDocumentSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

export type Template = z.infer<typeof templateSchema>
export type InstanceSettings = z.infer<typeof instanceSettingsSchema>
export type SignedDocument = z.infer<typeof signedDocumentSchema>
export type ResponsivaResult = z.infer<typeof responsivaResultSchema>

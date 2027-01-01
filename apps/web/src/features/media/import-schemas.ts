import { z } from 'zod'

const issueSchema = z.object({
  code: z.string(),
  severity: z.enum(['warning', 'error']),
  message: z.string(),
})

const rowSchema = z.object({
  key: z.string(),
  rowNumber: z.number(),
  status: z.enum(['ready', 'error']),
  mediaTypeId: z.string().nullable(),
  mediaTypeName: z.string(),
  identifier: z.string().nullable(),
  issues: z.array(issueSchema),
})

export const mediaImportPreviewSchema = z.object({
  rows: z.array(rowSchema),
})

const commitRowSchema = z.object({
  key: z.string(),
  rowNumber: z.number(),
  status: z.enum(['created', 'failed']),
  mediaId: z.string().optional(),
  message: z.string().optional(),
})

export const mediaImportCommitResultSchema = z.object({
  created: z.number(),
  failed: z.number(),
  rows: z.array(commitRowSchema),
})

export type MediaImportIssue = z.infer<typeof issueSchema>
export type MediaImportRow = z.infer<typeof rowSchema>
export type MediaImportPreview = z.infer<typeof mediaImportPreviewSchema>
export type MediaImportCommitResult = z.infer<
  typeof mediaImportCommitResultSchema
>

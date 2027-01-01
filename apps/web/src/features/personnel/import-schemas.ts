import { z } from 'zod'

const issueSchema = z.object({
  code: z.string(),
  severity: z.enum(['warning', 'error']),
  message: z.string(),
})

const candidateSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  employeeNumber: z.string().nullable(),
  email: z.string().nullable(),
  unitName: z.string().nullable(),
  buildingName: z.string().nullable(),
  administrativeStatus: z.string(),
})

const entrySchema = z.object({
  label: z.string(),
  value: z.string(),
})

const rowSchema = z.object({
  key: z.string(),
  rowNumber: z.number(),
  status: z.enum(['ready', 'error']),
  summary: z.string(),
  issues: z.array(issueSchema),
  candidates: z.array(candidateSchema),
  details: z.object({ entries: z.array(entrySchema) }),
})

export const personnelImportPreviewSchema = z.object({
  rows: z.array(rowSchema),
})

const commitRowSchema = z.object({
  key: z.string(),
  rowNumber: z.number(),
  status: z.enum(['created', 'failed']),
  personId: z.string().optional(),
  message: z.string().optional(),
})

export const personnelImportCommitResultSchema = z.object({
  created: z.number(),
  failed: z.number(),
  rows: z.array(commitRowSchema),
})

export type PersonnelImportIssue = z.infer<typeof issueSchema>
export type PersonnelImportCandidate = z.infer<typeof candidateSchema>
export type PersonnelImportRow = z.infer<typeof rowSchema>
export type PersonnelImportPreview = z.infer<
  typeof personnelImportPreviewSchema
>
export type PersonnelImportCommitResult = z.infer<
  typeof personnelImportCommitResultSchema
>

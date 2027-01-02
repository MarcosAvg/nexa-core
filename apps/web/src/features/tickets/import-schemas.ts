import { z } from 'zod'

export const IMPORT_SHEETS = [
  'creation',
  'modification',
  'termination',
  'block',
  'assignment',
  'failure_report',
  'replacement',
] as const

const importSheetSchema = z.enum(IMPORT_SHEETS)
const importRowStatusSchema = z.enum([
  'ready',
  'warning',
  'needs_resolution',
  'error',
])

const importIssueSchema = z.object({
  code: z.string(),
  severity: z.enum(['warning', 'error']),
  message: z.string(),
})

const importPersonCandidateSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  employeeNumber: z.string().nullable(),
  email: z.string().nullable(),
  unitName: z.string().nullable(),
  buildingName: z.string().nullable(),
  administrativeStatus: z.string(),
})

const importEntrySchema = z.object({
  label: z.string(),
  value: z.string(),
})

const importChangeSchema = z.object({
  label: z.string(),
  current: z.string(),
  next: z.string(),
})

const importAccessChangeSchema = z.object({
  label: z.string(),
  added: z.array(z.string()),
  removed: z.array(z.string()),
})

const importDuplicateTicketSchema = z.object({
  id: z.string(),
  status: z.string(),
  createdAt: z.string(),
})

const importRowSchema = z.object({
  key: z.string(),
  sheet: importSheetSchema,
  rowNumber: z.number(),
  status: importRowStatusSchema,
  summary: z.string(),
  issues: z.array(importIssueSchema),
  candidates: z.array(importPersonCandidateSchema),
  details: z.object({
    entries: z.array(importEntrySchema),
    changes: z.array(importChangeSchema).optional(),
    accessChanges: z.array(importAccessChangeSchema).optional(),
  }),
  duplicateTickets: z.array(importDuplicateTicketSchema),
})

const importRequesterSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  outOfScopeKeys: z.array(z.string()).default([]),
})

export const importPreviewSchema = z.object({
  rows: z.array(importRowSchema),
  requesters: z.array(importRequesterSchema),
})

export const importTemplateOptionsSchema = z.object({
  mediaTypes: z.array(z.object({ id: z.string(), name: z.string() })),
})

type ImportDecision = { targetPersonId?: string }

const importCommitRowResultSchema = z.object({
  key: z.string(),
  sheet: importSheetSchema,
  rowNumber: z.number(),
  status: z.enum(['created', 'failed']),
  ticketId: z.string().optional(),
  message: z.string().optional(),
  duplicates: z.array(importDuplicateTicketSchema).optional(),
})

export const importCommitResultSchema = z.object({
  created: z.number(),
  failed: z.number(),
  rows: z.array(importCommitRowResultSchema),
})

export type ImportRequester = z.infer<typeof importRequesterSchema>
export type ImportTemplateOptions = z.infer<typeof importTemplateOptionsSchema>
export type ImportSheet = z.infer<typeof importSheetSchema>
export type ImportRowStatus = z.infer<typeof importRowStatusSchema>
export type ImportRowDto = z.infer<typeof importRowSchema>
export type ImportPreviewDto = z.infer<typeof importPreviewSchema>
export type { ImportDecision }
export type ImportDecisions = Record<string, ImportDecision>
export type ImportCommitResult = z.infer<typeof importCommitResultSchema>

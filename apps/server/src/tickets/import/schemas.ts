import { z } from 'zod'

import { csvList } from '../../http/query.js'
import { IMPORT_MAX_ROWS, IMPORT_SHEETS } from './contract.js'

const sheetKeys = IMPORT_SHEETS.map((item) => item.key) as [string, ...string[]]
const rowKeySchema = z
  .string()
  .regex(
    new RegExp(`^(${sheetKeys.join('|')}):[1-9]\\d*$`),
    'Fila de importación inválida',
  )

const importDecisionSchema = z
  .object({
    targetPersonId: z.string().uuid().optional(),
  })
  .strict()

const importDecisionsSchema = z
  .record(z.string(), importDecisionSchema)
  .default({})

const importFileSchema = z.object({
  fileName: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine(
      (value) => value.toLowerCase().endsWith('.xlsx'),
      'Solo se admiten archivos .xlsx',
    ),
  fileBase64: z.string().min(1),
  decisions: importDecisionsSchema,
})

export const importTemplateQuerySchema = z.object({
  mediaTypeId: csvList(z.string().uuid()),
})

export const importPreviewSchema = importFileSchema

export const importCommitSchema = importFileSchema.extend({
  selected: z.array(rowKeySchema).min(1).max(IMPORT_MAX_ROWS),
  requesterId: z.string().uuid().optional(),
})

export const importReportSchema = importFileSchema.extend({
  selected: z.array(rowKeySchema).max(IMPORT_MAX_ROWS).default([]),
})

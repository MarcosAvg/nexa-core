import { z } from 'zod'

import { IMPORT_MAX_ROWS } from '../../tickets/import/contract.js'

const rowKeySchema = z
  .string()
  .regex(/^medios:[1-9]\d*$/, 'Fila de importación inválida')

export const mediaImportFileSchema = z.object({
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
})

export const mediaImportPreviewSchema = mediaImportFileSchema

export const mediaImportCommitSchema = mediaImportFileSchema.extend({
  selected: z.array(rowKeySchema).min(1).max(IMPORT_MAX_ROWS),
})

export const mediaImportReportSchema = mediaImportFileSchema.extend({
  selected: z.array(rowKeySchema).max(IMPORT_MAX_ROWS).default([]),
})

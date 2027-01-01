import { z } from 'zod'

import { IMPORT_MAX_ROWS } from '../../tickets/import/contract.js'

const creationKeySchema = z
  .string()
  .regex(/^creation:[1-9]\d*$/, 'Fila de importación inválida')

export const personnelImportFileSchema = z.object({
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

export const personnelImportPreviewSchema = personnelImportFileSchema

export const personnelImportCommitSchema = personnelImportFileSchema.extend({
  selected: z.array(creationKeySchema).min(1).max(IMPORT_MAX_ROWS),
})

export const personnelImportReportSchema = personnelImportFileSchema.extend({
  selected: z.array(creationKeySchema).max(IMPORT_MAX_ROWS).default([]),
})

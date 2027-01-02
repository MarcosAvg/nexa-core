import { z } from 'zod'

export const USAGE_ROUTE_BODY_LIMIT = 4 * 1024 * 1024

const fileNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine(
    (value) => value.toLowerCase().endsWith('.xlsx'),
    'Solo se admiten archivos .xlsx',
  )

const limitDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (AAAA-MM-DD)')

export const usageInputSchema = z.object({
  fileName: fileNameSchema,
  fileBase64: z.string().min(1),
  threshold: z.number().int().min(0).max(10000).optional(),
  creationLimitDate: limitDateSchema.optional(),
  inactivityLimitDate: limitDateSchema.optional(),
})

export const usageExportSchema = usageInputSchema.extend({
  organizationalUnitId: z.string().uuid().optional(),
})

export const usagePreviewSchema = usageInputSchema
export const usageZipSchema = usageInputSchema

export type UsageInput = z.infer<typeof usageInputSchema>
export type UsageExportInput = z.infer<typeof usageExportSchema>

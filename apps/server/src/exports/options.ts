import { z } from 'zod'

export const exportOptionsSchema = z
  .object({
    group: z.enum(['unit']).optional(),
    format: z.enum(['zip']).optional(),
  })
  .refine((value) => value.format !== 'zip' || value.group === 'unit', {
    message: 'format=zip requiere group=unit',
    path: ['format'],
  })

export function resolveExportOptions(query: unknown): {
  grouped: boolean
  zip: boolean
} {
  const parsed = exportOptionsSchema.parse(query)
  return {
    grouped: parsed.group === 'unit',
    zip: parsed.format === 'zip',
  }
}

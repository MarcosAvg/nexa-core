import { z } from 'zod'

const importDecisionSchema = z
  .object({
    targetPersonId: z.string().uuid().optional(),
  })
  .strict()

const importDecisionsSchema = z
  .record(z.string(), importDecisionSchema)
  .default({})

export const importPreviewSchema = z.object({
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

import { z } from 'zod'

export const mediaTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
})

export const mediaTypesResponseSchema = z.object({
  items: z.array(mediaTypeSchema),
})

export type MediaType = z.infer<typeof mediaTypeSchema>

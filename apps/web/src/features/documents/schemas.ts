import { z } from 'zod'

export const templateSchema = z.object({
  id: z.string(),
  name: z.string(),
  content: z.string(),
  version: z.number(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const templatesResponseSchema = z.object({
  items: z.array(templateSchema),
})

export type Template = z.infer<typeof templateSchema>

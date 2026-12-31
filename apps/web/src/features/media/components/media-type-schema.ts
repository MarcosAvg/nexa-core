import { z } from 'zod'

export const schema = z.object({
  name: z.string().trim().min(1, 'Ingresa el nombre').max(160),
  description: z.string().trim().max(500),
  color: z.string().min(1, 'Selecciona un color'),
  isActive: z.boolean(),
  buildingIds: z.array(z.string().uuid()),
  floorIds: z.array(z.string().uuid()),
  specialAccessIds: z.array(z.string().uuid()),
  requiresProgramming: z.boolean(),
  requiresResponsiva: z.boolean(),
  requiresIdentifier: z.boolean(),
})

export type FormValues = z.infer<typeof schema>

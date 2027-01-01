import { z } from 'zod'

const datePattern = /^\d{4}-\d{2}-\d{2}$/

export const personnelGrowthQuerySchema = z
  .object({
    from: z.string().regex(datePattern, 'Fecha inicial inválida').optional(),
    to: z.string().regex(datePattern, 'Fecha final inválida').optional(),
    mediaTypeId: z.string().uuid().optional(),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'La fecha inicial no puede ser mayor que la final',
    path: ['from'],
  })

export type PersonnelGrowthQuery = z.infer<typeof personnelGrowthQuerySchema>

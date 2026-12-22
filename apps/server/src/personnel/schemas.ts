import { z } from 'zod'

import { paginationSchema } from '../http/pagination.js'

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida')
const text = z.string().trim().min(1).max(160)
const employeeNumber = z.string().trim().min(1).max(120).nullable().optional()

const scheduleDaysSchema = z
  .array(z.number().int().min(1).max(7))
  .min(1)
  .max(7)
  .refine((days) => new Set(days).size === days.length, 'Días duplicados')

const personnelFields = {
  firstName: text,
  lastName: text,
  employeeNumber,
  organizationalUnitId: z.string().uuid(),
  areaTeam: text,
  position: text,
  buildingId: z.string().uuid(),
  baseFloorId: z.string().uuid(),
  scheduleStartTime: time,
  scheduleEndTime: time,
  scheduleDays: scheduleDaysSchema,
  userId: z.string().uuid().nullable().optional(),
}

export const personnelCreateSchema = z.object(personnelFields)

export const personnelUpdateSchema = z.object({
  firstName: text.optional(),
  lastName: text.optional(),
  employeeNumber,
  organizationalUnitId: z.string().uuid().optional(),
  areaTeam: text.optional(),
  position: text.optional(),
  buildingId: z.string().uuid().optional(),
  baseFloorId: z.string().uuid().optional(),
  scheduleStartTime: time.optional(),
  scheduleEndTime: time.optional(),
  scheduleDays: scheduleDaysSchema.optional(),
  userId: z.string().uuid().nullable().optional(),
})

export const personnelListQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(120).optional(),
  administrativeStatus: z.enum(['active', 'blocked', 'terminated']).optional(),
  accessSituation: z.enum(['without_access', 'partial', 'complete']).optional(),
  inProcess: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  organizationalUnitId: z.string().uuid().optional(),
  buildingId: z.string().uuid().optional(),
})

export const terminateSchema = z.object({
  mediaAction: z.enum(['return', 'retire']),
})

export const personAccessUpdateSchema = z.object({
  floorAccess: z
    .array(
      z.object({
        mediaTypeId: z.string().uuid(),
        floorIds: z.array(z.string().uuid()).max(200),
      }),
    )
    .max(100),
  specialAccessIds: z.array(z.string().uuid()).max(200),
})

export type PersonnelCreateInput = z.infer<typeof personnelCreateSchema>
export type PersonnelUpdateInput = z.infer<typeof personnelUpdateSchema>
export type PersonnelListQuery = z.infer<typeof personnelListQuerySchema>

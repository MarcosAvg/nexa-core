import { z } from 'zod'

const name = z.string().trim().min(1).max(160)
const description = z.string().trim().max(500).nullable().optional()

const sortOrder = z.number().int().min(0).nullable().optional()

const scheduleDays = z
  .array(z.number().int().min(1).max(7))
  .min(1)
  .max(7)
  .refine((days) => new Set(days).size === days.length, 'Días duplicados')
  .transform((days) => [...days].sort((a, b) => a - b))

export const scheduleCreateSchema = z.object({ name, days: scheduleDays })
export const scheduleUpdateSchema = z.object({
  name: name.optional(),
  days: scheduleDays.optional(),
})

export const buildingCreateSchema = z.object({
  name,
  sortOrder,
  isActive: z.boolean().default(true),
})

export const buildingUpdateSchema = z.object({
  name: name.optional(),
  sortOrder,
  isActive: z.boolean().optional(),
})

export const floorCreateSchema = z.object({
  buildingId: z.string().uuid(),
  name,
  sortOrder,
  isActive: z.boolean().default(true),
})

export const floorUpdateSchema = z.object({
  buildingId: z.string().uuid().optional(),
  name: name.optional(),
  sortOrder,
  isActive: z.boolean().optional(),
})

export const orgTypeCreateSchema = z.object({ name, description })
export const orgTypeUpdateSchema = z.object({
  name: name.optional(),
  description,
  isActive: z.boolean().optional(),
})

export const orgUnitCreateSchema = z.object({
  unitTypeId: z.string().uuid(),
  name,
  parentId: z.string().uuid().nullable().optional(),
})

export const orgUnitUpdateSchema = z.object({
  unitTypeId: z.string().uuid().optional(),
  name: name.optional(),
  parentId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
})

export type BuildingInput = z.infer<typeof buildingCreateSchema>
export type BuildingUpdateInput = z.infer<typeof buildingUpdateSchema>
export type FloorInput = z.infer<typeof floorCreateSchema>
export type FloorUpdateInput = z.infer<typeof floorUpdateSchema>
export type SpecialAccessInput = FloorInput
export type SpecialAccessUpdateInput = FloorUpdateInput
export type OrgTypeCreateInput = z.infer<typeof orgTypeCreateSchema>
export type OrgTypeUpdateInput = z.infer<typeof orgTypeUpdateSchema>
export type OrgUnitCreateInput = z.infer<typeof orgUnitCreateSchema>
export type OrgUnitUpdateInput = z.infer<typeof orgUnitUpdateSchema>
export type ScheduleCreateInput = z.infer<typeof scheduleCreateSchema>
export type ScheduleUpdateInput = z.infer<typeof scheduleUpdateSchema>

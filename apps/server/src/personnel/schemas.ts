import { z } from 'zod'

import { paginationSchema } from '../http/pagination.js'
import { csvList } from '../http/query.js'

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida')
const text = z.string().trim().min(1).max(160)
const employeeNumber = z.string().trim().min(1).max(120).nullable().optional()
const emailFormat = z
  .string()
  .trim()
  .toLowerCase()
  .email('Correo inválido')
  .max(254)
const email = emailFormat.nullable().optional()
const phoneFormat = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[0-9+\-().\s]+$/, 'Teléfono inválido')
const phone = phoneFormat.nullable().optional()

const personnelFields = {
  firstName: text,
  lastName: text,
  employeeNumber,
  email,
  phone,
  organizationalUnitId: z.string().uuid(),
  areaTeam: text,
  position: text,
  buildingId: z.string().uuid(),
  baseFloorId: z.string().uuid(),
  scheduleStartTime: time,
  scheduleEndTime: time,
  scheduleId: z.string().uuid(),
  userId: z.string().uuid().nullable().optional(),
}

const specialAccessGroups = z
  .array(
    z.object({
      mediaTypeId: z.string().uuid(),
      specialAccessIds: z.array(z.string().uuid()).max(200),
    }),
  )
  .max(100)

export const personAccessUpdateSchema = z.object({
  floorAccess: z
    .array(
      z.object({
        mediaTypeId: z.string().uuid(),
        floorIds: z.array(z.string().uuid()).max(200),
      }),
    )
    .max(100),
  specialAccess: specialAccessGroups.optional().default([]),
})

export const personnelCreateSchema = z.object({
  ...personnelFields,
  access: personAccessUpdateSchema.optional(),
})

export const personnelUpdateSchema = z.object({
  firstName: text.optional(),
  lastName: text.optional(),
  employeeNumber,
  email,
  phone,
  organizationalUnitId: z.string().uuid().optional(),
  areaTeam: text.optional(),
  position: text.optional(),
  buildingId: z.string().uuid().optional(),
  baseFloorId: z.string().uuid().optional(),
  scheduleStartTime: time.optional(),
  scheduleEndTime: time.optional(),
  scheduleId: z.string().uuid().optional(),
  userId: z.string().uuid().nullable().optional(),
  access: personAccessUpdateSchema.optional(),
})

export const personnelEmailUpdateSchema = z
  .object({ email: emailFormat })
  .strict()

export const personnelListQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(120).optional(),
  administrativeStatus: csvList(z.enum(['active', 'blocked', 'terminated'])),
  accessSituation: csvList(z.enum(['without_access', 'partial', 'complete'])),
  inProcess: csvList(z.enum(['true', 'false'])),
  organizationalUnitId: csvList(z.string().uuid()),
  buildingId: csvList(z.string().uuid()),
  baseFloorId: csvList(z.string().uuid()),
  mediaTypeId: csvList(z.string().uuid()),
})

export const personnelDuplicateQuerySchema = z.object({
  firstName: text,
  lastName: text,
})

export const terminateSchema = z.object({
  mediaAction: z.enum(['return', 'retire']),
})

export const personnelExportQuerySchema = personnelListQuerySchema.extend({
  exportMediaTypeId: csvList(z.string().uuid()),
})

export type PersonnelCreateInput = z.infer<typeof personnelCreateSchema>
export type PersonnelUpdateInput = z.infer<typeof personnelUpdateSchema>
export type PersonnelListQuery = z.infer<typeof personnelListQuerySchema>
export type PersonnelExportQuery = z.infer<typeof personnelExportQuerySchema>

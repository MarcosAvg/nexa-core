import { z } from 'zod'

import { csvListParam } from '@/lib/search-params'

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida')
const text = z.string().trim().min(1, 'Requerido').max(160)
const uuid = z.string().uuid('Selecciona una opción')

export const personAccessPayloadSchema = z.object({
  floorAccess: z.array(
    z.object({
      mediaTypeId: z.string(),
      floorIds: z.array(z.string()),
    }),
  ),
  specialAccess: z.array(
    z.object({
      mediaTypeId: z.string(),
      specialAccessIds: z.array(z.string()),
    }),
  ),
})

export type PersonAccessPayload = z.infer<typeof personAccessPayloadSchema>

export const personnelSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  employeeNumber: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  organizationalUnitId: z.string(),
  areaTeam: z.string(),
  position: z.string(),
  buildingId: z.string(),
  baseFloorId: z.string(),
  scheduleStartTime: z.string(),
  scheduleEndTime: z.string(),
  scheduleId: z.string().nullable(),
  scheduleName: z.string().nullable(),
  scheduleDays: z.array(z.number()),
  administrativeStatus: z.string(),
  userId: z.string().nullable(),
  accessSituation: z.string(),
  inProcess: z.boolean(),
  media: z.array(
    z.object({
      mediaTypeId: z.string(),
      mediaTypeName: z.string(),
      mediaTypeColor: z.string(),
      status: z.string(),
    }),
  ),
  floorAccess: z.array(
    z.object({
      mediaTypeId: z.string(),
      mediaTypeName: z.string(),
      buildingId: z.string(),
      buildingName: z.string(),
      floorId: z.string(),
      floorName: z.string(),
    }),
  ),
  specialAccesses: z.array(
    z.object({
      specialAccessId: z.string(),
      name: z.string(),
      mediaTypeId: z.string(),
      mediaTypeName: z.string(),
      buildingId: z.string(),
      buildingName: z.string(),
    }),
  ),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const personnelPageSchema = z.object({
  items: z.array(personnelSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

const duplicateCandidateSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  employeeNumber: z.string().nullable(),
  organizationalUnitId: z.string(),
  buildingId: z.string(),
  inScope: z.boolean(),
  mediaTypeNames: z.array(z.string()),
})

export const personnelCandidatesSchema = z.object({
  items: z.array(duplicateCandidateSchema),
})

export const personMediaSchema = z.object({
  id: z.string(),
  assignmentId: z.string(),
  mediaTypeId: z.string(),
  mediaTypeName: z.string(),
  mediaTypeColor: z.string(),
  identifier: z.string().nullable(),
  status: z.string(),
  assignedAt: z.string(),
  programmedAt: z.string().nullable(),
  deliveredAt: z.string().nullable(),
  requiresProgramming: z.boolean(),
  requiresResponsiva: z.boolean(),
  accessNodeIds: z.array(z.string()),
})

export const personMediaResponseSchema = z.object({
  items: z.array(personMediaSchema),
})

export const personnelSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  search: z.string().max(120).catch('').default(''),
  administrativeStatus: csvListParam(
    z.enum(['active', 'blocked', 'terminated']),
  ),
  accessSituation: csvListParam(
    z.enum(['without_access', 'partial', 'complete']),
  ),
  inProcess: csvListParam(z.enum(['true', 'false'])),
  organizationalUnitId: csvListParam(z.string()),
  buildingId: csvListParam(z.string()),
  baseFloorId: csvListParam(z.string()),
  mediaTypeId: csvListParam(z.string()),
  detailId: z.string().catch('').default(''),
})

export const personnelFormSchema = z
  .object({
    firstName: text,
    lastName: text,
    employeeNumber: z.string().trim().max(120),
    email: z
      .string()
      .trim()
      .max(254, 'Máximo 254 caracteres')
      .email('Correo electrónico inválido')
      .or(z.literal('')),
    phone: z
      .string()
      .trim()
      .max(40, 'Máximo 40 caracteres')
      .regex(/^[0-9+\-().\s]*$/, 'Teléfono inválido'),
    organizationalUnitId: uuid,
    areaTeam: text,
    position: text,
    buildingId: uuid,
    baseFloorId: uuid,
    scheduleStartTime: time,
    scheduleEndTime: time,
    scheduleId: z.string().uuid('Selecciona un horario'),
    userId: z.union([z.literal(''), z.string().uuid()]),
  })
  .refine((values) => values.scheduleEndTime > values.scheduleStartTime, {
    message: 'La hora de salida debe ser posterior a la de entrada',
    path: ['scheduleEndTime'],
  })

const accessOptionFloorSchema = z.object({
  id: z.string(),
  buildingId: z.string(),
  name: z.string(),
})

export const personAccessOptionsSchema = z.object({
  buildings: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      floors: z.array(accessOptionFloorSchema),
      specialAccesses: z.array(accessOptionFloorSchema),
    }),
  ),
  mediaTypes: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      color: z.string(),
      buildingIds: z.array(z.string()),
      floorIds: z.array(z.string()),
      specialAccessIds: z.array(z.string()),
    }),
  ),
})

export type Personnel = z.infer<typeof personnelSchema>
export type PersonAccessOptions = z.infer<typeof personAccessOptionsSchema>
export type PersonnelPage = z.infer<typeof personnelPageSchema>
export type DuplicateCandidate = z.infer<typeof duplicateCandidateSchema>
export type PersonMedia = z.infer<typeof personMediaSchema>
export type PersonnelSearch = z.infer<typeof personnelSearchSchema>
export type PersonnelFormValues = z.infer<typeof personnelFormSchema>

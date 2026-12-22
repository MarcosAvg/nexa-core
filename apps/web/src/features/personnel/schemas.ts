import { z } from 'zod'

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida')
const text = z.string().trim().min(1, 'Requerido').max(160)
const uuid = z.string().uuid('Selecciona una opción')

export const personnelSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  employeeNumber: z.string().nullable(),
  organizationalUnitId: z.string(),
  areaTeam: z.string(),
  position: z.string(),
  buildingNodeId: z.string(),
  baseFloorNodeId: z.string(),
  scheduleStartTime: z.string(),
  scheduleEndTime: z.string(),
  scheduleDays: z.array(z.number()),
  administrativeStatus: z.string(),
  userId: z.string().nullable(),
  accessSituation: z.string(),
  inProcess: z.boolean(),
  media: z.array(z.object({ mediaTypeName: z.string(), status: z.string() })),
  authorizedAccessNodeIds: z.array(z.string()),
  effectiveAccessNodeIds: z.array(z.string()),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const personnelPageSchema = z.object({
  items: z.array(personnelSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

const personMediaSchema = z.object({
  id: z.string(),
  assignmentId: z.string(),
  mediaTypeId: z.string(),
  mediaTypeName: z.string(),
  identifier: z.string().nullable(),
  status: z.string(),
  assignedAt: z.string(),
  deliveredAt: z.string().nullable(),
  accessNodeIds: z.array(z.string()),
})

export const personMediaResponseSchema = z.object({
  items: z.array(personMediaSchema),
})

export const personnelSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  search: z.string().trim().max(120).catch('').default(''),
  administrativeStatus: z
    .enum(['', 'active', 'blocked', 'terminated'])
    .catch('')
    .default(''),
  accessSituation: z
    .enum(['', 'without_access', 'partial', 'complete'])
    .catch('')
    .default(''),
  inProcess: z.enum(['', 'true', 'false']).catch('').default(''),
  organizationalUnitId: z.string().catch('').default(''),
  buildingNodeId: z.string().catch('').default(''),
})

export const personnelFormSchema = z
  .object({
    firstName: text,
    lastName: text,
    employeeNumber: z.string().trim().max(120),
    organizationalUnitId: uuid,
    areaTeam: text,
    position: text,
    buildingNodeId: uuid,
    baseFloorNodeId: uuid,
    scheduleStartTime: time,
    scheduleEndTime: time,
    scheduleDays: z
      .array(z.number().int().min(1).max(7))
      .min(1, 'Selecciona al menos un día')
      .max(7),
    userId: z.union([z.literal(''), z.string().uuid()]),
  })
  .refine((values) => values.scheduleEndTime > values.scheduleStartTime, {
    message: 'La hora de salida debe ser posterior a la de entrada',
    path: ['scheduleEndTime'],
  })

export type Personnel = z.infer<typeof personnelSchema>
export type PersonnelPage = z.infer<typeof personnelPageSchema>
export type PersonMedia = z.infer<typeof personMediaSchema>
export type PersonnelSearch = z.infer<typeof personnelSearchSchema>
export type PersonnelFormValues = z.infer<typeof personnelFormSchema>

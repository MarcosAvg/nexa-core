import { z } from 'zod'

export const personnelDashboardSchema = z.object({
  total: z.number(),
  byAdministrativeStatus: z.object({
    active: z.number(),
    blocked: z.number(),
    terminated: z.number(),
  }),
  byAccessSituation: z.object({
    withoutAccess: z.number(),
    partial: z.number(),
    complete: z.number(),
    inProcess: z.number(),
  }),
  byBuilding: z.array(
    z.object({
      buildingId: z.string(),
      buildingName: z.string(),
      total: z.number(),
      active: z.number(),
    }),
  ),
  byFloor: z.array(
    z.object({
      buildingId: z.string(),
      buildingName: z.string(),
      floorId: z.string(),
      floorName: z.string(),
      total: z.number(),
    }),
  ),
  byUnit: z.array(
    z.object({
      unitId: z.string(),
      unitName: z.string(),
      total: z.number(),
      active: z.number(),
    }),
  ),
  unitsByBuilding: z.array(
    z.object({
      buildingId: z.string(),
      buildingName: z.string(),
      units: z.array(
        z.object({
          unitId: z.string(),
          unitName: z.string(),
          total: z.number(),
        }),
      ),
    }),
  ),
})

const statusCountsSchema = z.object({
  available: z.number(),
  assigned: z.number(),
  delivered: z.number(),
  blocked: z.number(),
  retired: z.number(),
})

export const mediaDashboardSchema = z.object({
  stock: statusCountsSchema.extend({ total: z.number() }),
  byType: z.array(
    statusCountsSchema.extend({
      mediaTypeId: z.string(),
      name: z.string(),
      color: z.string().nullable(),
      total: z.number(),
      requiredPeople: z.number(),
      readyPeople: z.number(),
    }),
  ),
  pendingDeliveries: z.object({
    total: z.number(),
    pendingProgramming: z.number(),
    pendingResponsiva: z.number(),
  }),
})

const requestedTicketsSchema = z.object({
  total: z.number(),
  active: z.number(),
  byStatus: z.record(z.string(), z.number()),
  byType: z.record(z.string(), z.number()),
  byOutcome: z.record(z.string(), z.number()),
  avgResolutionSeconds: z.number().nullable(),
  recent: z.array(
    z.object({
      id: z.string(),
      type: z.string(),
      status: z.string(),
      createdAt: z.string(),
      updatedAt: z.string(),
    }),
  ),
})

export const ticketDashboardSchema = z.object({
  total: z.number(),
  byStatus: z.record(z.string(), z.number()),
  byType: z.record(z.string(), z.number()),
  byOutcome: z.record(z.string(), z.number()),
  avgResolutionSeconds: z.number().nullable(),
  avgActiveAgeSeconds: z.number().nullable(),
  active: z.object({
    open: z.number(),
    inProgress: z.number(),
    paused: z.number(),
    aging: z.object({
      underOneDay: z.number(),
      oneToThreeDays: z.number(),
      threeToSevenDays: z.number(),
      overSevenDays: z.number(),
    }),
  }),
  mine: z.object({
    requested: requestedTicketsSchema,
    attending: z.object({
      active: z.number(),
      inProgress: z.number(),
      paused: z.number(),
    }),
  }),
})

const growthDeltaSchema = z.object({
  initial: z.number(),
  final: z.number(),
  increment: z.number(),
  percent: z.number().nullable(),
})

export const provisionalDashboardSchema = z.object({
  date: z.string(),
  total: z.number(),
  uniquePeople: z.number(),
  recent: z.array(
    z.object({
      id: z.string(),
      personName: z.string(),
      buildingName: z.string(),
      reasonName: z.string(),
      recordedAt: z.string(),
      statusAtRegistration: z.string(),
    }),
  ),
})

export const personnelGrowthSchema = z.object({
  startDate: z.string(),
  endDate: z.string(),
  minCreatedDate: z.string().nullable(),
  totals: growthDeltaSchema,
  byUnit: z.array(
    growthDeltaSchema.extend({
      id: z.string(),
      name: z.string(),
      buildings: z.array(z.string()),
    }),
  ),
  byBuilding: z.array(
    growthDeltaSchema.extend({
      id: z.string(),
      name: z.string(),
    }),
  ),
  byFloor: z.array(
    growthDeltaSchema.extend({
      buildingId: z.string(),
      buildingName: z.string(),
      floorId: z.string(),
      floorName: z.string(),
    }),
  ),
})

export type PersonnelDashboard = z.infer<typeof personnelDashboardSchema>
export type MediaDashboard = z.infer<typeof mediaDashboardSchema>
export type TicketDashboard = z.infer<typeof ticketDashboardSchema>
export type PersonnelGrowth = z.infer<typeof personnelGrowthSchema>
export type ProvisionalDashboard = z.infer<typeof provisionalDashboardSchema>
export type PersonnelGrowthQuery = {
  from?: string
  to?: string
  mediaTypeId?: string
}

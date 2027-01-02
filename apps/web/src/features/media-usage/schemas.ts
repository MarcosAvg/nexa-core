import { z } from 'zod'

export const usageLevelSchema = z.enum(['sin_uso', 'bajo', 'moderado', 'alto'])

export const mediaUsageOptionsSchema = z.object({
  mediaType: z.object({ id: z.string(), name: z.string() }).nullable(),
  defaultThreshold: z.number(),
})

const usageDuplicateSchema = z.object({
  folio: z.string(),
  occurrences: z.number(),
  totalCount: z.number(),
  rows: z.array(
    z.object({
      count: z.number(),
      daysInactive: z.number().nullable(),
    }),
  ),
})

const matchedUsageRowSchema = z.object({
  personId: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  employeeNumber: z.string().nullable(),
  email: z.string().nullable(),
  organizationalUnitId: z.string(),
  organizationalUnitName: z.string(),
  buildingId: z.string(),
  buildingName: z.string(),
  baseFloorId: z.string(),
  baseFloorName: z.string(),
  administrativeStatus: z.string(),
  mediaId: z.string(),
  mediaIdentifier: z.string().nullable(),
  mediaStatus: z.string(),
  count: z.number(),
  daysInactive: z.number().nullable(),
  usageLevel: usageLevelSchema,
})

const unmatchedUsageRowSchema = z.object({
  folio: z.string(),
  count: z.number(),
  daysInactive: z.number().nullable(),
})

export const mediaUsagePreviewSchema = z.object({
  mediaType: z.object({ id: z.string(), name: z.string() }),
  threshold: z.number(),
  totalRows: z.number(),
  uniqueFolios: z.number(),
  matchedCount: z.number(),
  unmatchedCount: z.number(),
  totalUses: z.number(),
  averageUses: z.number(),
  lowUseCount: z.number(),
  noUseCount: z.number(),
  duplicates: z.array(usageDuplicateSchema),
  matched: z.array(matchedUsageRowSchema),
  unmatched: z.array(unmatchedUsageRowSchema),
  units: z.array(
    z.object({
      unitId: z.string(),
      unitName: z.string(),
      matchedCount: z.number(),
    }),
  ),
})

export type UsageLevel = z.infer<typeof usageLevelSchema>
export type UsageDuplicate = z.infer<typeof usageDuplicateSchema>
export type MatchedUsageRow = z.infer<typeof matchedUsageRowSchema>
export type UnmatchedUsageRow = z.infer<typeof unmatchedUsageRowSchema>
export type MediaUsagePreview = z.infer<typeof mediaUsagePreviewSchema>
export type MediaUsageOptions = z.infer<typeof mediaUsageOptionsSchema>

import { z } from 'zod'

import { paginationSchema } from '../http/pagination.js'
import { csvList } from '../http/query.js'

const directoryFilters = {
  search: z.string().trim().max(120).optional(),
  organizationalUnitId: csvList(z.string().uuid()),
  buildingId: csvList(z.string().uuid()),
}

export const directoryContactListQuerySchema =
  paginationSchema.extend(directoryFilters)

export const directoryContactExportQuerySchema = z.object(directoryFilters)

export const directoryContactCreateSchema = z
  .object({ personId: z.string().uuid() })
  .strict()

export const directoryPersonParamSchema = z.object({
  personId: z.string().uuid(),
})

export type DirectoryContactListQuery = z.infer<
  typeof directoryContactListQuerySchema
>
export type DirectoryContactExportQuery = z.infer<
  typeof directoryContactExportQuerySchema
>
export type DirectoryContactCreateInput = z.infer<
  typeof directoryContactCreateSchema
>

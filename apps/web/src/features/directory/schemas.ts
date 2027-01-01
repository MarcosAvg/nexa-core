import { z } from 'zod'

import { csvListParam } from '@/lib/search-params'

export const directoryContactSchema = z.object({
  personId: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  employeeNumber: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  organizationalUnitId: z.string(),
  organizationalUnitName: z.string(),
  buildingId: z.string(),
  buildingName: z.string(),
  baseFloorId: z.string(),
  baseFloorName: z.string(),
  createdAt: z.string(),
})
export type DirectoryContact = z.infer<typeof directoryContactSchema>

export const directoryContactPageSchema = z.object({
  items: z.array(directoryContactSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})
export type DirectoryPage = z.infer<typeof directoryContactPageSchema>

export const directoryEmailsResponseSchema = z.object({
  emails: z.array(z.string()),
})

export const directorySearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  search: z.string().max(120).catch('').default(''),
  organizationalUnitId: csvListParam(z.string()),
  buildingId: csvListParam(z.string()),
})
export type DirectorySearch = z.infer<typeof directorySearchSchema>

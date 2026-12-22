import { z } from 'zod'

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

export const uuidParamSchema = z.object({
  id: z.string().uuid(),
})

export type Pagination = z.infer<typeof paginationSchema>

export type PageResult<T> = {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export function offsetOf(page: number, pageSize: number): number {
  return (page - 1) * pageSize
}

export function pageResult<T>(
  items: T[],
  total: number,
  pagination: Pagination,
): PageResult<T> {
  return {
    items,
    total,
    page: pagination.page,
    pageSize: pagination.pageSize,
  }
}

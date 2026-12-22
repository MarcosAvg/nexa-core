import { z } from 'zod'

export const notificationSchema = z.object({
  id: z.string(),
  eventType: z.string(),
  resourceType: z.string().nullable(),
  resourceId: z.string().nullable(),
  ticketId: z.string().nullable(),
  readAt: z.string().nullable(),
  createdAt: z.string(),
})

export const notificationPageSchema = z.object({
  items: z.array(notificationSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  unreadCount: z.number(),
})

export const notificationSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  unread: z.enum(['', 'true', 'false']).catch('').default(''),
})

export type NotificationItem = z.infer<typeof notificationSchema>
export type NotificationPage = z.infer<typeof notificationPageSchema>
export type NotificationSearch = z.infer<typeof notificationSearchSchema>

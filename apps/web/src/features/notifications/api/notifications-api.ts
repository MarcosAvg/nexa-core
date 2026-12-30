import { z } from 'zod'

import { apiFetch } from '@/lib/api-client'
import {
  notificationPageSchema,
  notificationSchema,
  type NotificationItem,
  type NotificationPage,
  type NotificationSearch,
} from '../schemas'

export async function fetchNotifications(
  query: NotificationSearch,
): Promise<NotificationPage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: '20',
  })
  if (query.unread) params.set('unread', query.unread)
  const data = await apiFetch<unknown>(
    `/api/notifications?${params.toString()}`,
  )
  return notificationPageSchema.parse(data)
}

export async function markNotificationRead(
  id: string,
): Promise<NotificationItem> {
  const data = await apiFetch<unknown>(`/api/notifications/${id}/read`, {
    method: 'POST',
  })
  return notificationSchema.parse(data)
}

export async function markAllNotificationsRead(): Promise<number> {
  const data = await apiFetch<unknown>('/api/notifications/read-all', {
    method: 'POST',
  })
  return z.object({ updated: z.number() }).parse(data).updated
}

export async function deleteNotification(id: string): Promise<void> {
  await apiFetch<void>(`/api/notifications/${id}`, { method: 'DELETE' })
}

export async function deleteAllNotifications(): Promise<number> {
  const data = await apiFetch<unknown>('/api/notifications', {
    method: 'DELETE',
  })
  return z.object({ deleted: z.number() }).parse(data).deleted
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  const data = await apiFetch<unknown>('/api/notifications/unread-count')
  return z.object({ unreadCount: z.number() }).parse(data).unreadCount
}

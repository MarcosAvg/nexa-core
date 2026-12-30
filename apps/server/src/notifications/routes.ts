import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { paginationSchema, uuidParamSchema } from '../http/pagination.js'
import { requireActor } from '../authorization/guards.js'
import {
  countUnreadNotifications,
  deleteAllNotifications,
  deleteNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './service.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

const listQuerySchema = paginationSchema.extend({
  unread: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
})

export async function registerNotificationRoutes(
  app: FastifyInstance,
  { db, auth, config }: RouteDeps,
): Promise<void> {
  app.get('/api/notifications', async (request) => {
    const actor = await requireActor(auth, request, config)
    const query = listQuerySchema.parse(request.query)
    return listNotifications(db, actor.id, query)
  })

  app.get('/api/notifications/unread-count', async (request) => {
    const actor = await requireActor(auth, request, config)
    return { unreadCount: await countUnreadNotifications(db, actor.id) }
  })

  app.post('/api/notifications/read-all', async (request) => {
    const actor = await requireActor(auth, request, config)
    return markAllNotificationsRead(db, actor.id)
  })

  app.post('/api/notifications/:id/read', async (request) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    return markNotificationRead(db, actor.id, id)
  })

  app.delete('/api/notifications', async (request) => {
    const actor = await requireActor(auth, request, config)
    return deleteAllNotifications(db, actor.id)
  })

  app.delete('/api/notifications/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    await deleteNotification(db, actor.id, id)
    return reply.status(204).send()
  })
}

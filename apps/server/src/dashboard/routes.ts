import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { getMediaDashboard } from './media-metrics.js'
import { getPersonnelDashboard } from './personnel-metrics.js'
import { getTicketDashboard } from './ticket-metrics.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

export async function registerDashboardRoutes(
  app: FastifyInstance,
  { db, auth, config }: RouteDeps,
): Promise<void> {
  app.get('/api/dashboard/personnel', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    return getPersonnelDashboard(db, actor)
  })

  app.get('/api/dashboard/media', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.view')
    return getMediaDashboard(db, actor)
  })

  app.get('/api/dashboard/tickets', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.view')
    return getTicketDashboard(db, actor)
  })
}

import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { listPendingDeliveries } from './pending-deliveries.js'
import { pendingDeliveriesQuerySchema } from './schemas.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

const VIEW_CAPABILITIES = [
  'personnel.view',
  'media.view',
  'tickets.view',
] as const

export async function registerDeliveryRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  const { db, auth, config } = deps

  app.get('/api/pending-deliveries', async (request) => {
    const actor = await requireActor(auth, request, config)
    const allowed = VIEW_CAPABILITIES.some((capability) =>
      actor.capabilities.includes(capability),
    )
    if (!allowed) {
      throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
    }
    const query = pendingDeliveriesQuerySchema.parse(request.query)
    return listPendingDeliveries(db, actor, query)
  })
}

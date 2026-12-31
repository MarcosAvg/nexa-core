import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { exportFileName, XLSX_MIME } from '../exports/workbook.js'
import { buildPendingDeliveriesExport } from './export.js'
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

  async function pendingActor(request: Parameters<typeof requireActor>[1]) {
    const actor = await requireActor(auth, request, config)
    const allowed = VIEW_CAPABILITIES.some((capability) =>
      actor.capabilities.includes(capability),
    )
    if (!allowed) {
      throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
    }
    return actor
  }

  app.get('/api/pending-deliveries', async (request) => {
    const actor = await pendingActor(request)
    const query = pendingDeliveriesQuerySchema.parse(request.query)
    return listPendingDeliveries(db, actor, query)
  })

  app.get('/api/pending-deliveries/export', async (request, reply) => {
    const actor = await pendingActor(request)
    const query = pendingDeliveriesQuerySchema.parse(request.query)
    const buffer = await buildPendingDeliveriesExport(db, actor, query)
    return reply
      .header('content-type', XLSX_MIME)
      .header(
        'content-disposition',
        `attachment; filename="${exportFileName('Por_Entregar_Nexa')}"`,
      )
      .send(buffer)
  })
}

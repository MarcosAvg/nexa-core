import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { exportFileName, XLSX_MIME } from '../exports/workbook.js'
import { getPersonnelGrowth } from './growth.js'
import { buildPersonnelGrowthExport } from './growth-export.js'
import { getMediaDashboard } from './media-metrics.js'
import { getPersonnelDashboard } from './personnel-metrics.js'
import { getProvisionalDashboard } from './provisional-metrics.js'
import { personnelGrowthQuerySchema } from './schemas.js'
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

  app.get('/api/dashboard/personnel/growth', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    const query = personnelGrowthQuerySchema.parse(request.query)
    return getPersonnelGrowth(db, actor, query)
  })

  app.get('/api/dashboard/personnel/growth/export', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    const query = personnelGrowthQuerySchema.parse(request.query)
    const buffer = await buildPersonnelGrowthExport(db, actor, query)
    return reply
      .header('content-type', XLSX_MIME)
      .header(
        'content-disposition',
        `attachment; filename="${exportFileName('Crecimiento_Personal_Nexa')}"`,
      )
      .send(buffer)
  })

  app.get('/api/dashboard/media', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.view')
    return getMediaDashboard(db, actor)
  })

  app.get('/api/dashboard/tickets', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.view')
    return getTicketDashboard(db, actor)
  })

  app.get('/api/dashboard/provisional', async (request) => {
    const actor = await requireActor(
      auth,
      request,
      config,
      'provisional_access.view',
    )
    return getProvisionalDashboard(db, actor)
  })
}

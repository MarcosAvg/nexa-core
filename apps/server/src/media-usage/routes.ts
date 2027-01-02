import type { FastifyInstance, FastifyRequest } from 'fastify'

import type { Capability } from '../authorization/capabilities.js'
import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { XLSX_MIME } from '../exports/workbook.js'
import { AppError } from '../http/errors.js'
import { getMediaUsageOptions } from './options.js'
import { buildMediaUsageTemplate } from './template.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

const USAGE_CAPABILITIES: Capability[] = ['media.view', 'personnel.view']

async function requireUsageAccess(
  auth: AuthService,
  request: FastifyRequest,
  config: AppConfig,
) {
  const actor = await requireActor(auth, request, config)
  const allowed = USAGE_CAPABILITIES.every((capability) =>
    actor.capabilities.includes(capability),
  )
  if (!allowed) {
    throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
  }
  return actor
}

export async function registerMediaUsageRoutes(
  app: FastifyInstance,
  { db, auth, config }: RouteDeps,
): Promise<void> {
  app.get('/api/media-usage/options', async (request) => {
    await requireUsageAccess(auth, request, config)
    return getMediaUsageOptions(db)
  })

  app.get('/api/media-usage/template', async (request, reply) => {
    await requireUsageAccess(auth, request, config)
    const buffer = await buildMediaUsageTemplate(db)
    return reply
      .header('content-type', XLSX_MIME)
      .header(
        'content-disposition',
        'attachment; filename="Plantilla_Conteo_Uso_Medios.xlsx"',
      )
      .send(buffer)
  })
}

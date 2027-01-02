import { randomUUID } from 'node:crypto'

import Fastify, {
  type FastifyInstance,
  type FastifyServerOptions,
} from 'fastify'

import { registerAuditRoutes } from './audit/routes.js'
import { registerAuthRoutes } from './auth/routes.js'
import type { AuthService } from './auth/service.js'
import { registerAuthorizationRoutes } from './authorization/routes.js'
import type { AppConfig } from './config.js'
import { registerDashboardRoutes } from './dashboard/routes.js'
import type { Database } from './db/client.js'
import { registerDeliveryRoutes } from './deliveries/routes.js'
import { registerDirectoryRoutes } from './directory/routes.js'
import { registerDocumentRoutes } from './documents/routes.js'
import { FileStore } from './files/store.js'
import { registerLegacyImportRoutes } from './legacy-import/routes.js'
import { errorHandler, registerNotFoundHandler } from './http/errors.js'
import { registerHealthRoutes, type ReadinessProbe } from './http/health.js'
import { registerOriginGuard } from './http/origin.js'
import { registerSecurity } from './http/security.js'
import { registerStatic } from './http/static.js'
import { registerMediaRoutes } from './media/routes.js'
import { registerMediaUsageRoutes } from './media-usage/routes.js'
import { registerNotificationRoutes } from './notifications/routes.js'
import { registerPersonnelRoutes } from './personnel/routes.js'
import { registerProvisionalAccessRoutes } from './provisional-access/routes.js'
import { registerStructureRoutes } from './structure/routes.js'
import { registerTicketRoutes } from './tickets/routes.js'

export type BuildAppOptions = {
  config: AppConfig
  readiness: ReadinessProbe
  auth: AuthService
  db: Database
  logger?: FastifyServerOptions['logger']
}

function buildLogger(config: AppConfig): FastifyServerOptions['logger'] {
  if (config.NODE_ENV === 'test' || config.LOG_LEVEL === 'silent') return false

  return {
    level: config.LOG_LEVEL,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
      ],
      censor: '[redacted]',
    },
  }
}

export async function buildApp({
  config,
  readiness,
  auth,
  db,
  logger,
}: BuildAppOptions): Promise<FastifyInstance> {
  const files = new FileStore(config.FILES_DIR)
  const routeDeps = { db, auth, config }
  const app = Fastify({
    logger: logger ?? buildLogger(config),
    bodyLimit: config.BODY_LIMIT_BYTES,
    trustProxy: config.TRUST_PROXY,
    requestIdHeader: 'x-request-id',
    genReqId: () => randomUUID(),
  })

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('x-request-id', request.id)
    return payload
  })

  await registerSecurity(app, config.isProduction)
  registerOriginGuard(app)
  registerHealthRoutes(app, readiness, config.HEALTH_TIMEOUT_MS)
  await registerAuthRoutes(app, auth, config)
  await registerAuthorizationRoutes(app, routeDeps)
  await registerStructureRoutes(app, routeDeps)
  await registerPersonnelRoutes(app, routeDeps)
  await registerDirectoryRoutes(app, routeDeps)
  await registerMediaRoutes(app, routeDeps)
  await registerMediaUsageRoutes(app, routeDeps)
  await registerDeliveryRoutes(app, routeDeps)
  await registerDocumentRoutes(app, { ...routeDeps, files })
  await registerTicketRoutes(app, routeDeps)
  await registerNotificationRoutes(app, routeDeps)
  await registerAuditRoutes(app, routeDeps)
  await registerProvisionalAccessRoutes(app, routeDeps)
  await registerDashboardRoutes(app, routeDeps)
  await registerLegacyImportRoutes(app, { ...routeDeps, files })

  if (config.STATIC_DIR) {
    await registerStatic(app, config.STATIC_DIR)
  }
  registerNotFoundHandler(app, config.STATIC_DIR)
  app.setErrorHandler(errorHandler)

  return app
}

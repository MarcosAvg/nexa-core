import type { FastifyInstance, FastifyRequest } from 'fastify'

import type { Capability } from '../authorization/capabilities.js'
import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { XLSX_MIME } from '../exports/workbook.js'
import { ZIP_MIME } from '../exports/units.js'
import { AppError } from '../http/errors.js'
import {
  buildMediaUsageExport,
  buildMediaUsageZip,
  usageExportFileName,
  usageZipFileName,
} from './export.js'
import { getMediaUsageOptions } from './options.js'
import {
  USAGE_ROUTE_BODY_LIMIT,
  usageExportSchema,
  usagePreviewSchema,
  usageZipSchema,
} from './schemas.js'
import { previewMediaUsage } from './service.js'
import { buildMediaUsageTemplate } from './template.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

const USAGE_CAPABILITIES: Capability[] = ['media.view', 'personnel.view']

async function requireUsageView(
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

async function usageFileNameFor(
  db: Database,
  kind: 'xlsx' | 'zip',
): Promise<string> {
  const options = await getMediaUsageOptions(db)
  const mediaTypeName = options.mediaType?.name ?? 'Medios'
  return kind === 'zip'
    ? usageZipFileName(mediaTypeName)
    : usageExportFileName(mediaTypeName)
}

function registerUsageCatalogRoutes(
  app: FastifyInstance,
  { db, auth, config }: RouteDeps,
): void {
  app.get('/api/media-usage/options', async (request) => {
    await requireUsageView(auth, request, config)
    return getMediaUsageOptions(db)
  })

  app.get('/api/media-usage/template', async (request, reply) => {
    await requireUsageView(auth, request, config)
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

function registerUsagePreviewRoute(
  app: FastifyInstance,
  { db, auth, config }: RouteDeps,
): void {
  app.post(
    '/api/media-usage/preview',
    { bodyLimit: USAGE_ROUTE_BODY_LIMIT },
    async (request) => {
      const actor = await requireUsageView(auth, request, config)
      const input = usagePreviewSchema.parse(request.body)
      return previewMediaUsage({ db, actor, input })
    },
  )
}

function registerUsageExportRoute(
  app: FastifyInstance,
  { db, auth, config }: RouteDeps,
): void {
  app.post(
    '/api/media-usage/export',
    { bodyLimit: USAGE_ROUTE_BODY_LIMIT },
    async (request, reply) => {
      const actor = await requireUsageView(auth, request, config)
      const input = usageExportSchema.parse(request.body)
      const buffer = await buildMediaUsageExport(db, actor, input)
      return reply
        .header('content-type', XLSX_MIME)
        .header(
          'content-disposition',
          `attachment; filename="${await usageFileNameFor(db, 'xlsx')}"`,
        )
        .send(buffer)
    },
  )
}

function registerUsageZipRoute(
  app: FastifyInstance,
  { db, auth, config }: RouteDeps,
): void {
  app.post(
    '/api/media-usage/export/zip',
    { bodyLimit: USAGE_ROUTE_BODY_LIMIT },
    async (request, reply) => {
      const actor = await requireUsageView(auth, request, config)
      const input = usageZipSchema.parse(request.body)
      const buffer = await buildMediaUsageZip(db, actor, input)
      return reply
        .header('content-type', ZIP_MIME)
        .header(
          'content-disposition',
          `attachment; filename="${await usageFileNameFor(db, 'zip')}"`,
        )
        .send(buffer)
    },
  )
}

export async function registerMediaUsageRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  registerUsageCatalogRoutes(app, deps)
  registerUsagePreviewRoute(app, deps)
  registerUsageExportRoute(app, deps)
  registerUsageZipRoute(app, deps)
}

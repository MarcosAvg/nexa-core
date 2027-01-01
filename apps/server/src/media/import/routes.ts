import type { FastifyInstance } from 'fastify'

import type { AuthService } from '../../auth/service.js'
import { requireActor } from '../../authorization/guards.js'
import type { AppConfig } from '../../config.js'
import type { Database } from '../../db/client.js'
import { exportFileName, XLSX_MIME } from '../../exports/workbook.js'
import { IMPORT_ROUTE_BODY_LIMIT } from '../../tickets/import/contract.js'
import { buildMediaImportTemplate } from './template.js'
import { commitMediaImport, previewMediaImport } from './service.js'
import { buildMediaImportConflictReport } from './report.js'
import {
  mediaImportCommitSchema,
  mediaImportPreviewSchema,
  mediaImportReportSchema,
} from './schemas.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

async function registerTemplateRoute(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  const { db, auth, config } = deps
  app.get('/api/access-media/import/template', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const buffer = await buildMediaImportTemplate(db, actor)
    return reply
      .header('content-type', XLSX_MIME)
      .header(
        'content-disposition',
        'attachment; filename="Plantilla_Medios_Inventario.xlsx"',
      )
      .send(buffer)
  })
}

function registerPreviewRoute(app: FastifyInstance, deps: RouteDeps): void {
  const { db, auth, config } = deps
  app.post(
    '/api/access-media/import/preview',
    { bodyLimit: IMPORT_ROUTE_BODY_LIMIT },
    async (request) => {
      const actor = await requireActor(auth, request, config, 'media.manage')
      const body = mediaImportPreviewSchema.parse(request.body)
      return previewMediaImport({
        db,
        actor,
        fileName: body.fileName,
        fileBase64: body.fileBase64,
      })
    },
  )
}

function registerCommitRoute(app: FastifyInstance, deps: RouteDeps): void {
  const { db, auth, config } = deps
  app.post(
    '/api/access-media/import/commit',
    { bodyLimit: IMPORT_ROUTE_BODY_LIMIT },
    async (request) => {
      const actor = await requireActor(auth, request, config, 'media.manage')
      const body = mediaImportCommitSchema.parse(request.body)
      return commitMediaImport({
        db,
        actor,
        fileName: body.fileName,
        fileBase64: body.fileBase64,
        selected: body.selected,
      })
    },
  )
}

function registerReportRoute(app: FastifyInstance, deps: RouteDeps): void {
  const { db, auth, config } = deps
  app.post(
    '/api/access-media/import/report',
    { bodyLimit: IMPORT_ROUTE_BODY_LIMIT },
    async (request, reply) => {
      const actor = await requireActor(auth, request, config, 'media.manage')
      const body = mediaImportReportSchema.parse(request.body)
      const buffer = await buildMediaImportConflictReport({
        db,
        actor,
        fileName: body.fileName,
        fileBase64: body.fileBase64,
        selected: body.selected,
      })
      return reply
        .header('content-type', XLSX_MIME)
        .header(
          'content-disposition',
          `attachment; filename="${exportFileName('Reporte_Conflictos_Importacion_Medios')}"`,
        )
        .send(buffer)
    },
  )
}

export async function registerMediaImportRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  await registerTemplateRoute(app, deps)
  registerPreviewRoute(app, deps)
  registerCommitRoute(app, deps)
  registerReportRoute(app, deps)
}

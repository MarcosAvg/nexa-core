import type { FastifyInstance } from 'fastify'

import type { AuthService } from '../../auth/service.js'
import { requireActor } from '../../authorization/guards.js'
import type { AppConfig } from '../../config.js'
import type { Database } from '../../db/client.js'
import { exportFileName, XLSX_MIME } from '../../exports/workbook.js'
import { commitTicketImport } from './commit.js'
import { loadImportCatalog } from './catalog.js'
import { IMPORT_ROUTE_BODY_LIMIT } from './contract.js'
import { previewTicketImport } from './preview.js'
import { buildTicketImportConflictReport } from './report.js'
import {
  importCommitSchema,
  importPreviewSchema,
  importReportSchema,
  importTemplateQuerySchema,
} from './schemas.js'
import { buildTicketImportTemplate } from './template.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

function registerTemplateRoute(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/api/tickets/import/template', async (request, reply) => {
    const actor = await requireActor(
      deps.auth,
      request,
      deps.config,
      'tickets.create',
    )
    const query = importTemplateQuerySchema.parse(request.query)
    const buffer = await buildTicketImportTemplate(
      deps.db,
      actor,
      query.mediaTypeId,
    )
    return reply
      .header('content-type', XLSX_MIME)
      .header(
        'content-disposition',
        'attachment; filename="Plantilla_Solicitudes_Nexa.xlsx"',
      )
      .send(buffer)
  })
  app.get('/api/tickets/import/options', async (request) => {
    const actor = await requireActor(
      deps.auth,
      request,
      deps.config,
      'tickets.create',
    )
    const catalog = await loadImportCatalog(deps.db, actor)
    return {
      mediaTypes: catalog.mediaTypes.map((type) => ({
        id: type.id,
        name: type.name,
      })),
    }
  })
}

function registerPreviewRoute(app: FastifyInstance, deps: RouteDeps): void {
  app.post(
    '/api/tickets/import/preview',
    { bodyLimit: IMPORT_ROUTE_BODY_LIMIT },
    async (request) => {
      const actor = await requireActor(
        deps.auth,
        request,
        deps.config,
        'tickets.create',
      )
      const body = importPreviewSchema.parse(request.body)
      return previewTicketImport({
        db: deps.db,
        actor,
        fileName: body.fileName,
        fileBase64: body.fileBase64,
        decisions: body.decisions,
      })
    },
  )
}

function registerCommitRoute(app: FastifyInstance, deps: RouteDeps): void {
  app.post(
    '/api/tickets/import/commit',
    { bodyLimit: IMPORT_ROUTE_BODY_LIMIT },
    async (request) => {
      const actor = await requireActor(
        deps.auth,
        request,
        deps.config,
        'tickets.create',
      )
      const body = importCommitSchema.parse(request.body)
      return commitTicketImport({
        db: deps.db,
        actor,
        fileName: body.fileName,
        fileBase64: body.fileBase64,
        selected: body.selected,
        decisions: body.decisions,
        requesterId: body.requesterId,
      })
    },
  )
}

function registerReportRoute(app: FastifyInstance, deps: RouteDeps): void {
  app.post(
    '/api/tickets/import/conflict-report',
    { bodyLimit: IMPORT_ROUTE_BODY_LIMIT },
    async (request, reply) => {
      const actor = await requireActor(
        deps.auth,
        request,
        deps.config,
        'tickets.create',
      )
      const body = importReportSchema.parse(request.body)
      const buffer = await buildTicketImportConflictReport({
        db: deps.db,
        actor,
        fileName: body.fileName,
        fileBase64: body.fileBase64,
        decisions: body.decisions,
        selected: body.selected,
      })
      return reply
        .header('content-type', XLSX_MIME)
        .header(
          'content-disposition',
          `attachment; filename="${exportFileName('Reporte_Conflictos_Importacion')}"`,
        )
        .send(buffer)
    },
  )
}

export async function registerTicketImportRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  registerTemplateRoute(app, deps)
  registerPreviewRoute(app, deps)
  registerCommitRoute(app, deps)
  registerReportRoute(app, deps)
}

import type { FastifyInstance } from 'fastify'

import type { AuthService } from '../../auth/service.js'
import { requireActor } from '../../authorization/guards.js'
import type { AppConfig } from '../../config.js'
import type { Database } from '../../db/client.js'
import { commitTicketImport } from './commit.js'
import { IMPORT_ROUTE_BODY_LIMIT } from './contract.js'
import { previewTicketImport } from './preview.js'
import { importCommitSchema, importPreviewSchema } from './schemas.js'
import { buildTicketImportTemplate } from './template.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

function registerTemplateRoute(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/api/tickets/import/template', async (request, reply) => {
    const actor = await requireActor(
      deps.auth,
      request,
      deps.config,
      'tickets.create',
    )
    const buffer = await buildTicketImportTemplate(deps.db, actor)
    return reply
      .header('content-type', XLSX_MIME)
      .header(
        'content-disposition',
        'attachment; filename="Plantilla_Solicitudes_Nexa.xlsx"',
      )
      .send(buffer)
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

export async function registerTicketImportRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  registerTemplateRoute(app, deps)
  registerPreviewRoute(app, deps)
  registerCommitRoute(app, deps)
}

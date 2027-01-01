import type { FastifyInstance } from 'fastify'

import type { AuthService } from '../../auth/service.js'
import { requireActor } from '../../authorization/guards.js'
import type { AppConfig } from '../../config.js'
import type { Database } from '../../db/client.js'
import { exportFileName, XLSX_MIME } from '../../exports/workbook.js'
import { IMPORT_ROUTE_BODY_LIMIT } from '../../tickets/import/contract.js'
import { buildTicketImportTemplate } from '../../tickets/import/template.js'
import { commitPersonnelImport } from './commit.js'
import { previewPersonnelImport } from './preview.js'
import { buildPersonnelImportConflictReport } from './report.js'
import {
  personnelImportCommitSchema,
  personnelImportPreviewSchema,
  personnelImportReportSchema,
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
  app.get('/api/personnel/import/template', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'personnel.manage')
    const buffer = await buildTicketImportTemplate(db, actor)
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
  const { db, auth, config } = deps
  app.post(
    '/api/personnel/import/preview',
    { bodyLimit: IMPORT_ROUTE_BODY_LIMIT },
    async (request) => {
      const actor = await requireActor(
        auth,
        request,
        config,
        'personnel.manage',
      )
      const body = personnelImportPreviewSchema.parse(request.body)
      return previewPersonnelImport({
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
    '/api/personnel/import/commit',
    { bodyLimit: IMPORT_ROUTE_BODY_LIMIT },
    async (request) => {
      const actor = await requireActor(
        auth,
        request,
        config,
        'personnel.manage',
      )
      const body = personnelImportCommitSchema.parse(request.body)
      return commitPersonnelImport({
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
    '/api/personnel/import/report',
    { bodyLimit: IMPORT_ROUTE_BODY_LIMIT },
    async (request, reply) => {
      const actor = await requireActor(
        auth,
        request,
        config,
        'personnel.manage',
      )
      const body = personnelImportReportSchema.parse(request.body)
      const buffer = await buildPersonnelImportConflictReport({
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
          `attachment; filename="${exportFileName('Reporte_Conflictos_Importacion_Personal')}"`,
        )
        .send(buffer)
    },
  )
}

export async function registerPersonnelImportRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  await registerTemplateRoute(app, deps)
  registerPreviewRoute(app, deps)
  registerCommitRoute(app, deps)
  registerReportRoute(app, deps)
}

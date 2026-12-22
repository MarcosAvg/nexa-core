import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import type { FileStore } from '../files/store.js'
import { uuidParamSchema } from '../http/pagination.js'
import { listSignedDocuments } from './list.js'
import {
  createGeneratedResponsiva,
  createUploadedResponsiva,
  getSignedDocumentFile,
} from './responsivas.js'
import {
  generatedResponsivaSchema,
  signedDocumentsQuerySchema,
  templateCreateSchema,
  templateUpdateSchema,
  uploadedResponsivaSchema,
} from './schemas.js'
import {
  createTemplate,
  deleteTemplate,
  getTemplate,
  listTemplates,
  updateTemplate,
} from './templates.js'

type TemplateDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

type ResponsivaDeps = TemplateDeps & { files: FileStore }

async function registerTemplateRoutes(
  app: FastifyInstance,
  deps: TemplateDeps,
) {
  const { db, auth, config } = deps

  app.get('/api/document-templates', async (request) => {
    await requireActor(auth, request, config, 'catalogs.view')
    return { items: await listTemplates(db) }
  })

  app.get('/api/document-templates/:id', async (request) => {
    await requireActor(auth, request, config, 'catalogs.view')
    const { id } = uuidParamSchema.parse(request.params)
    return getTemplate(db, id)
  })

  app.post('/api/document-templates', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const input = templateCreateSchema.parse(request.body)
    return reply.status(201).send(await createTemplate(db, actor, input))
  })

  app.patch('/api/document-templates/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const input = templateUpdateSchema.parse(request.body)
    return updateTemplate(db, actor, id, input)
  })

  app.delete('/api/document-templates/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteTemplate(db, actor, id)
    return reply.status(204).send()
  })
}

async function registerDocumentListRoute(
  app: FastifyInstance,
  deps: ResponsivaDeps,
) {
  const { db, auth, config } = deps

  app.get('/api/signed-documents', async (request) => {
    const actor = await requireActor(auth, request, config, 'responsives.view')
    const query = signedDocumentsQuerySchema.parse(request.query)
    return listSignedDocuments(db, actor, query)
  })
}

async function registerResponsivaRoutes(
  app: FastifyInstance,
  deps: ResponsivaDeps,
) {
  const { db, auth, config, files } = deps

  app.post(
    '/api/assignments/:id/responsivas/generated',
    async (request, reply) => {
      const actor = await requireActor(
        auth,
        request,
        config,
        'responsives.manage',
      )
      const { id } = uuidParamSchema.parse(request.params)
      const input = generatedResponsivaSchema.parse(request.body)
      return reply.status(201).send(
        await createGeneratedResponsiva({
          db,
          files,
          actor,
          assignmentId: id,
          input,
        }),
      )
    },
  )

  app.post(
    '/api/assignments/:id/responsivas/uploaded',
    async (request, reply) => {
      const actor = await requireActor(
        auth,
        request,
        config,
        'responsives.manage',
      )
      const { id } = uuidParamSchema.parse(request.params)
      const input = uploadedResponsivaSchema.parse(request.body)
      return reply.status(201).send(
        await createUploadedResponsiva({
          db,
          files,
          actor,
          assignmentId: id,
          input,
        }),
      )
    },
  )

  app.get('/api/signed-documents/:id/file', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'responsives.view')
    const { id } = uuidParamSchema.parse(request.params)
    const file = await getSignedDocumentFile(db, files, actor, id)
    return reply
      .type('application/pdf')
      .header('content-disposition', `inline; filename="${file.fileName}"`)
      .send(file.buffer)
  })
}

export async function registerDocumentRoutes(
  app: FastifyInstance,
  deps: ResponsivaDeps,
): Promise<void> {
  await registerTemplateRoutes(app, deps)
  await registerDocumentListRoute(app, deps)
  await registerResponsivaRoutes(app, deps)
}

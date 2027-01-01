import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import type { FileStore } from '../files/store.js'
import { uuidParamSchema } from '../http/pagination.js'
import { listSignedDocuments } from './list.js'
import { contentDispositionHeader } from './filename.js'
import { previewResponsiva } from './generated.js'
import {
  createGeneratedResponsiva,
  createUploadedResponsiva,
} from './responsivas.js'
import { getSignedDocumentFile } from './signed-file.js'
import {
  generatedResponsivaSchema,
  instanceSettingsUpdateSchema,
  previewResponsivaSchema,
  signedDocumentsQuerySchema,
  templateBackgroundSchema,
  templateCreateSchema,
  templateUpdateSchema,
  uploadedResponsivaSchema,
} from './schemas.js'
import { reorderSchema } from '../ordering.js'
import {
  getInstanceSettings,
  getMailTemplates,
  updateInstanceSettings,
} from './settings.js'
import {
  clearTemplateBackground,
  loadTemplateBackground,
  updateTemplateBackground,
} from './template-background.js'
import {
  createTemplate,
  deleteTemplate,
  getTemplate,
  listTemplates,
  reorderTemplates,
  updateTemplate,
} from './templates.js'

type ResponsivaDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
  files: FileStore
}

async function registerTemplateRoutes(
  app: FastifyInstance,
  deps: ResponsivaDeps,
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

  app.patch('/api/document-templates/order', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    await reorderTemplates(db, actor, reorderSchema.parse(request.body))
    return reply.status(204).send()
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

  app.get('/api/instance-settings', async (request) => {
    await requireActor(auth, request, config, 'catalogs.view')
    return getInstanceSettings(db)
  })

  app.get('/api/mail-templates', async (request) => {
    await requireActor(auth, request, config)
    return getMailTemplates(db)
  })

  app.put('/api/instance-settings', async (request) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const input = instanceSettingsUpdateSchema.parse(request.body)
    return updateInstanceSettings(db, actor, input)
  })
}

async function registerTemplateBackgroundRoutes(
  app: FastifyInstance,
  deps: ResponsivaDeps,
) {
  const { db, auth, config, files } = deps
  app.get('/api/document-templates/:id/background', async (request, reply) => {
    await requireActor(auth, request, config, 'catalogs.view')
    const { id } = uuidParamSchema.parse(request.params)
    const background = await loadTemplateBackground(db, id, files)
    return reply
      .type(background.extension === 'jpg' ? 'image/jpeg' : 'image/png')
      .send(background.buffer)
  })
  app.put('/api/document-templates/:id/background', async (request) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const input = templateBackgroundSchema.parse(request.body)
    return updateTemplateBackground({
      db,
      files,
      actor,
      id,
      imageBase64: input.imageBase64,
    })
  })
  app.delete('/api/document-templates/:id/background', async (request) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return clearTemplateBackground(db, files, actor, id)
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

async function registerPreviewRoute(
  app: FastifyInstance,
  deps: ResponsivaDeps,
) {
  const { db, files, auth, config } = deps
  app.post(
    '/api/assignments/:id/responsivas/preview',
    async (request, reply) => {
      const actor = await requireActor(
        auth,
        request,
        config,
        'responsives.manage',
      )
      const { id } = uuidParamSchema.parse(request.params)
      const input = previewResponsivaSchema.parse(request.body)
      const pdf = await previewResponsiva({
        db,
        files,
        actor,
        assignmentId: id,
        input,
      })
      return reply
        .type('application/pdf')
        .header(
          'content-disposition',
          'inline; filename="responsiva-borrador.pdf"',
        )
        .send(pdf)
    },
  )
}

async function registerSignedFileRoute(
  app: FastifyInstance,
  deps: ResponsivaDeps,
) {
  const { db, auth, config, files } = deps
  app.get('/api/signed-documents/:id/file', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'responsives.view')
    const { id } = uuidParamSchema.parse(request.params)
    const file = await getSignedDocumentFile(db, files, actor, id)
    return reply
      .type('application/pdf')
      .header('content-disposition', contentDispositionHeader(file.fileName))
      .send(file.buffer)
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
}

export async function registerDocumentRoutes(
  app: FastifyInstance,
  deps: ResponsivaDeps,
): Promise<void> {
  await registerTemplateRoutes(app, deps)
  await registerTemplateBackgroundRoutes(app, deps)
  await registerDocumentListRoute(app, deps)
  await registerPreviewRoute(app, deps)
  await registerResponsivaRoutes(app, deps)
  await registerSignedFileRoute(app, deps)
}

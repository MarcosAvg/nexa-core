import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { uuidParamSchema } from '../http/pagination.js'
import {
  deliverAssignmentWithoutResponsiva,
  programAssignment,
} from './assignment-actions.js'
import { assignMedia, reactivateMedia, retireMedia } from './assignments.js'
import { retireAssignment, returnAssignment } from './assignment-close.js'
import { createAndAssignMedia } from './create-and-assign.js'
import { listMediaAssignments } from './history.js'
import { listPersonMedia } from './person-media.js'
import { replacePersonMedia } from './replacement.js'
import { createTicket } from '../tickets/tickets.js'
import { actionModeFor, directResult, ticketResult } from '../tickets/shared.js'
import { createMedia, getMedia, updateMedia } from './inventory.js'
import { findMediaByIdentifier, listMedia } from './list.js'
import { buildMediaExport } from './export.js'
import { exportFileName, XLSX_MIME } from '../exports/workbook.js'
import {
  assignSchema,
  mediaCreateAndAssignSchema,
  mediaCreateSchema,
  mediaListQuerySchema,
  mediaLookupQuerySchema,
  mediaTypeCreateSchema,
  mediaTypeUpdateSchema,
  mediaUpdateSchema,
  failureReportSchema,
  mediaAssignmentRequestSchema,
  replaceMediaSchema,
  replacementRequestSchema,
} from './schemas.js'
import {
  createMediaType,
  deleteMediaType,
  listMediaTypes,
  reorderMediaTypes,
  updateMediaType,
} from './types.js'
import { reorderSchema } from '../ordering.js'
import { registerMediaImportRoutes } from './import/routes.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

async function registerMediaTypeRoutes(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/media-types', async (request) => {
    const actor = await requireActor(auth, request, config, 'catalogs.view')
    return { items: await listMediaTypes(db, actor) }
  })

  app.get('/api/access-media/types', async (request) => {
    const actor = await requireActor(auth, request, config)
    const allowed =
      actor.capabilities.includes('media.view') ||
      actor.capabilities.includes('tickets.create') ||
      actor.capabilities.includes('tickets.attend')
    if (!allowed) {
      throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
    }
    const items = (await listMediaTypes(db, actor)).filter(
      (type) => type.isActive,
    )
    return { items }
  })

  app.post('/api/media-types', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const input = mediaTypeCreateSchema.parse(request.body)
    return reply.status(201).send(await createMediaType(db, actor, input))
  })

  app.patch('/api/media-types/order', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    await reorderMediaTypes(db, actor, reorderSchema.parse(request.body))
    return reply.status(204).send()
  })

  app.patch('/api/media-types/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const input = mediaTypeUpdateSchema.parse(request.body)
    return updateMediaType(db, actor, id, input)
  })

  app.delete('/api/media-types/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteMediaType(db, actor, id)
    return reply.status(204).send()
  })
}

async function registerMediaExportRoute(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps
  app.get('/api/access-media/export', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'media.view')
    const query = mediaListQuerySchema.parse(request.query)
    const buffer = await buildMediaExport(db, actor, query)
    return reply
      .header('content-type', XLSX_MIME)
      .header(
        'content-disposition',
        `attachment; filename="${exportFileName('Medios_Nexa')}"`,
      )
      .send(buffer)
  })
}

async function registerMediaInventoryRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
) {
  const { db, auth, config } = deps

  app.get('/api/access-media', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.view')
    const query = mediaListQuerySchema.parse(request.query)
    return listMedia(db, actor, query)
  })

  app.get('/api/access-media/lookup', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const query = mediaLookupQuerySchema.parse(request.query)
    return { media: await findMediaByIdentifier(db, actor, query) }
  })

  app.post('/api/access-media/create-and-assign', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const input = mediaCreateAndAssignSchema.parse(request.body)
    return reply.status(201).send(await createAndAssignMedia(db, actor, input))
  })

  app.get('/api/access-media/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.view')
    const { id } = uuidParamSchema.parse(request.params)
    return getMedia(db, actor, id)
  })

  app.get('/api/access-media/:id/assignments', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.view')
    const { id } = uuidParamSchema.parse(request.params)
    return { items: await listMediaAssignments(db, actor, id) }
  })

  app.post('/api/access-media', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const input = mediaCreateSchema.parse(request.body)
    return reply.status(201).send(await createMedia(db, actor, input))
  })

  app.get('/api/personnel/:id/media', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    const { id } = uuidParamSchema.parse(request.params)
    return { items: await listPersonMedia(db, actor, id) }
  })

  app.patch('/api/access-media/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const input = mediaUpdateSchema.parse(request.body)
    return updateMedia(db, actor, id, input)
  })

  app.post('/api/access-media/:id/retire', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return retireMedia(db, actor, id)
  })

  app.post('/api/access-media/:id/reactivate', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return reactivateMedia(db, actor, id)
  })
}

async function registerAssignmentRoutes(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.post('/api/personnel/:id/replace-media', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    if (actionModeFor(actor, 'media.manage') === 'ticket') {
      const { description, ...requestData } = replacementRequestSchema
        .strict()
        .parse(request.body)
      const { ticket, duplicates } = await createTicket(db, actor, {
        type: 'replacement',
        targetPersonId: id,
        description: description ?? null,
        requestData,
      })
      return reply.status(202).send(ticketResult(ticket, duplicates))
    }
    const input = replaceMediaSchema.strict().parse(request.body)
    const result = await replacePersonMedia(db, actor, id, input)
    return reply.status(201).send(directResult(result))
  })

  app.post('/api/personnel/:id/assignment-request', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'tickets.create')
    const { id } = uuidParamSchema.parse(request.params)
    const input = mediaAssignmentRequestSchema.parse(request.body)
    const { ticket, duplicates } = await createTicket(db, actor, {
      type: 'assignment',
      targetPersonId: id,
      description: input.description ?? null,
      requestData: { mediaTypeId: input.mediaTypeId },
    })
    return reply.status(202).send(ticketResult(ticket, duplicates))
  })

  app.post('/api/access-media/:id/assignments', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const { personId } = assignSchema.parse(request.body)
    return reply.status(201).send(await assignMedia(db, actor, id, personId))
  })

  app.post('/api/assignments/:id/program', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return programAssignment(db, actor, id)
  })

  app.post('/api/assignments/:id/deliver', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return deliverAssignmentWithoutResponsiva(db, actor, id)
  })

  app.post('/api/assignments/:id/return', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return returnAssignment(db, actor, id)
  })

  app.post('/api/assignments/:id/retire', async (request) => {
    const actor = await requireActor(auth, request, config, 'media.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return retireAssignment(db, actor, id)
  })
}

async function registerFailureReportRoute(
  app: FastifyInstance,
  deps: RouteDeps,
) {
  const { db, auth, config } = deps

  app.post('/api/access-media/:id/failure-report', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const allowed =
      actor.capabilities.includes('tickets.create') ||
      actor.capabilities.includes('media.manage')
    if (!allowed) {
      throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
    }
    const { id } = uuidParamSchema.parse(request.params)
    const input = failureReportSchema.strict().parse(request.body)
    const { ticket, duplicates } = await createTicket(db, actor, {
      type: 'failure_report',
      targetMediaId: id,
      description: input.description ?? null,
      requestData: {},
    })
    return reply.status(202).send(ticketResult(ticket, duplicates))
  })
}

export async function registerMediaRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  await registerMediaTypeRoutes(app, deps)
  await registerMediaExportRoute(app, deps)
  await registerMediaImportRoutes(app, deps)
  await registerMediaInventoryRoutes(app, deps)
  await registerAssignmentRoutes(app, deps)
  await registerFailureReportRoute(app, deps)
}

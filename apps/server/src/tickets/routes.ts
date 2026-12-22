import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import type { FileStore } from '../files/store.js'
import { AppError } from '../http/errors.js'
import { uuidParamSchema } from '../http/pagination.js'
import { addAttachment, addComment, getAttachmentFile } from './interactions.js'
import { getTicketOptions, getTicketResolveContext } from './options.js'
import {
  attachmentSchema,
  commentSchema,
  pauseSchema,
  rejectSchema,
  resolveSchema,
  ticketCreateSchema,
  ticketListQuerySchema,
} from './schemas.js'
import {
  createTicket,
  getTicket,
  listTickets,
  resolveTicket,
  transitionTicket,
} from './tickets.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
  files: FileStore
}

async function registerTicketCrud(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/tickets', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.view')
    return listTickets(db, actor, ticketListQuerySchema.parse(request.query))
  })

  app.get('/api/tickets/options', async (request) => {
    const actor = await requireActor(auth, request, config)
    const allowed =
      actor.capabilities.includes('tickets.create') ||
      actor.capabilities.includes('tickets.attend')
    if (!allowed) {
      throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
    }
    return getTicketOptions(db, actor)
  })

  app.get('/api/tickets/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.view')
    const { id } = uuidParamSchema.parse(request.params)
    return getTicket(db, actor, id)
  })

  app.get('/api/tickets/:id/resolve-context', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.attend')
    const { id } = uuidParamSchema.parse(request.params)
    return getTicketResolveContext(db, actor, id)
  })

  app.post('/api/tickets', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'tickets.create')
    const input = ticketCreateSchema.parse(request.body)
    return reply.status(201).send(await createTicket(db, actor, input))
  })
}

async function registerTicketTransitions(
  app: FastifyInstance,
  deps: RouteDeps,
) {
  const { db, auth, config } = deps

  app.post('/api/tickets/:id/start', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.attend')
    const { id } = uuidParamSchema.parse(request.params)
    return transitionTicket(db, actor, { id, action: 'start' })
  })

  app.post('/api/tickets/:id/resume', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.attend')
    const { id } = uuidParamSchema.parse(request.params)
    return transitionTicket(db, actor, { id, action: 'resume' })
  })

  app.post('/api/tickets/:id/pause', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.attend')
    const { id } = uuidParamSchema.parse(request.params)
    const { reason } = pauseSchema.parse(request.body)
    return transitionTicket(db, actor, { id, action: 'pause', reason })
  })

  app.post('/api/tickets/:id/reject', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.attend')
    const { id } = uuidParamSchema.parse(request.params)
    const { reason } = rejectSchema.parse(request.body)
    return transitionTicket(db, actor, { id, action: 'reject', reason })
  })

  app.post('/api/tickets/:id/cancel', async (request) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    return transitionTicket(db, actor, { id, action: 'cancel' })
  })

  app.post('/api/tickets/:id/resolve', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.attend')
    const { id } = uuidParamSchema.parse(request.params)
    const input = resolveSchema.parse(request.body)
    return resolveTicket(db, actor, id, input)
  })
}

async function registerTicketInteractions(
  app: FastifyInstance,
  deps: RouteDeps,
) {
  const { db, auth, config, files } = deps

  app.post('/api/tickets/:id/comments', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    const { body } = commentSchema.parse(request.body)
    return reply.status(201).send(await addComment(db, actor, id, body))
  })

  app.post('/api/tickets/:id/attachments', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    const input = attachmentSchema.parse(request.body)
    return reply
      .status(201)
      .send(await addAttachment({ db, files, actor, ticketId: id, input }))
  })

  app.get('/api/ticket-attachments/:id/file', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    const file = await getAttachmentFile(db, files, actor, id)
    return reply
      .type(file.mimeType)
      .header('content-disposition', `inline; filename="${file.fileName}"`)
      .send(file.buffer)
  })
}

export async function registerTicketRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  await registerTicketCrud(app, deps)
  await registerTicketTransitions(app, deps)
  await registerTicketInteractions(app, deps)
}

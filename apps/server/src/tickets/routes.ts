import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { uuidParamSchema } from '../http/pagination.js'
import { registerTicketImportRoutes } from './import/routes.js'
import { addComment } from './interactions.js'
import { getTicketMetrics } from './metrics.js'
import {
  getTicketMediaOptions,
  getTicketOptions,
  getTicketResolveContext,
} from './options.js'
import {
  commentSchema,
  pauseSchema,
  rejectSchema,
  resolveSchema,
  ticketListQuerySchema,
  ticketMediaOptionsQuerySchema,
} from './schemas.js'
import {
  getTicket,
  listTickets,
  resolveTicket,
  transitionTicket,
} from './tickets.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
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

  app.get('/api/tickets/metrics', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.view')
    return getTicketMetrics(db, actor)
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

  app.get('/api/tickets/:id/media-options', async (request) => {
    const actor = await requireActor(auth, request, config, 'tickets.attend')
    const { id } = uuidParamSchema.parse(request.params)
    const { mediaTypeId } = ticketMediaOptionsQuerySchema.parse(request.query)
    return getTicketMediaOptions(db, actor, id, mediaTypeId)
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
  const { db, auth, config } = deps

  app.post('/api/tickets/:id/comments', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    const { body } = commentSchema.parse(request.body)
    return reply.status(201).send(await addComment(db, actor, id, body))
  })
}

export async function registerTicketRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  await registerTicketCrud(app, deps)
  await registerTicketTransitions(app, deps)
  await registerTicketInteractions(app, deps)
  await registerTicketImportRoutes(app, deps)
}

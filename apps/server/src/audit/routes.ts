import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { paginationSchema } from '../http/pagination.js'
import { csvList } from '../http/query.js'
import {
  listAuditEvents,
  listAuditFilterOptions,
  purgeAuditEvents,
} from './service.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

const isoDate = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Fecha inválida')

const auditQuerySchema = paginationSchema.extend({
  entityType: csvList(z.string().trim().min(1).max(120)),
  entityId: z.string().trim().min(1).max(120).optional(),
  actorId: csvList(z.string().uuid()),
  action: csvList(z.string().trim().min(1).max(80)),
  hasTicket: csvList(z.enum(['true', 'false'])),
  q: z.string().trim().min(1).max(120).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
})

const purgeSchema = z.object({ cutoffAt: isoDate })

export async function registerAuditRoutes(
  app: FastifyInstance,
  { db, auth, config }: RouteDeps,
): Promise<void> {
  app.get('/api/audit-events', async (request) => {
    await requireActor(auth, request, config, 'audit.view')
    return listAuditEvents(db, auditQuerySchema.parse(request.query))
  })

  app.get('/api/audit-events/options', async (request) => {
    await requireActor(auth, request, config, 'audit.view')
    return listAuditFilterOptions(db)
  })

  app.post('/api/audit-events/purge', async (request) => {
    const actor = await requireActor(auth, request, config, 'audit.purge')
    const { cutoffAt } = purgeSchema.parse(request.body)
    return purgeAuditEvents(db, actor.id, cutoffAt)
  })
}

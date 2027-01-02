import type { FastifyInstance } from 'fastify'

import { requireActor, requireAnyCapability } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { uuidParamSchema } from '../http/pagination.js'
import { listMediaTypes } from '../media/types.js'
import { listBuildings } from '../structure/buildings.js'
import { createTicket } from '../tickets/tickets.js'
import { actionModeFor, directResult, ticketResult } from '../tickets/shared.js'
import { replacePersonAccess } from './access-actions.js'
import { findPersonnelDuplicates } from './duplicates.js'
import {
  blockPersonnel,
  createPersonnel,
  getPersonnel,
  listPersonnel,
  reactivatePersonnel,
  terminatePersonnel,
  unblockPersonnel,
  updatePersonnel,
  updatePersonnelEmail,
} from './service.js'
import {
  buildPersonnelExport,
  buildPersonnelExportByUnit,
  buildPersonnelExportZip,
} from './export.js'
import { registerPersonnelImportRoutes } from './import/routes.js'
import { resolveExportOptions } from '../exports/options.js'
import { ZIP_MIME } from '../exports/units.js'
import { exportFileName, XLSX_MIME } from '../exports/workbook.js'
import {
  personAccessUpdateSchema,
  personnelCreateSchema,
  personnelDuplicateQuerySchema,
  personnelEmailUpdateSchema,
  personnelExportQuerySchema,
  personnelListQuerySchema,
  personnelUpdateSchema,
  terminateSchema,
} from './schemas.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

function registerPersonnelExportRoute(
  app: FastifyInstance,
  deps: RouteDeps,
): void {
  const { db, auth, config } = deps
  app.get('/api/personnel/export', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    const options = resolveExportOptions(request.query)
    const query = personnelExportQuerySchema.parse(request.query)
    if (options.zip) {
      const buffer = await buildPersonnelExportZip(db, actor, query)
      return reply
        .header('content-type', ZIP_MIME)
        .header(
          'content-disposition',
          `attachment; filename="${exportFileName('Personal_Por_Unidad', 'zip')}"`,
        )
        .send(buffer)
    }
    const buffer = options.grouped
      ? await buildPersonnelExportByUnit(db, actor, query)
      : await buildPersonnelExport(db, actor, query)
    return reply
      .header('content-type', XLSX_MIME)
      .header(
        'content-disposition',
        `attachment; filename="${exportFileName('Personal_Nexa')}"`,
      )
      .send(buffer)
  })
}

async function registerPersonnelReads(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/personnel', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    return listPersonnel(
      db,
      actor,
      personnelListQuerySchema.parse(request.query),
    )
  })

  app.get('/api/personnel/duplicate-candidates', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    const query = personnelDuplicateQuerySchema.parse(request.query)
    return { items: await findPersonnelDuplicates(db, actor, query) }
  })

  app.get('/api/personnel/access-options', async (request) => {
    const actor = await requireActor(auth, request, config)
    const allowed =
      actor.capabilities.includes('personnel.view') ||
      actor.capabilities.includes('tickets.create') ||
      actor.capabilities.includes('tickets.attend')
    if (!allowed) {
      throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
    }
    const [buildings, mediaTypes] = await Promise.all([
      listBuildings(db, actor),
      listMediaTypes(db, actor),
    ])
    return {
      buildings,
      mediaTypes: mediaTypes.filter((type) => type.isActive),
    }
  })

  registerPersonnelExportRoute(app, deps)

  app.get('/api/personnel/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    const { id } = uuidParamSchema.parse(request.params)
    return getPersonnel(db, actor, id)
  })
}

async function registerPersonnelWrites(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.post('/api/personnel', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const input = personnelCreateSchema.strict().parse(request.body)
    if (actionModeFor(actor, 'personnel.manage') === 'ticket') {
      const { ticket, duplicates } = await createTicket(db, actor, {
        type: 'creation',
        requestData: input,
      })
      return reply.status(202).send(ticketResult(ticket, duplicates))
    }
    const person = await createPersonnel(db, actor, input)
    return reply.status(201).send(directResult(person))
  })

  app.patch('/api/personnel/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    const input = personnelUpdateSchema.strict().parse(request.body)
    if (actionModeFor(actor, 'personnel.manage') === 'ticket') {
      const { ticket, duplicates } = await createTicket(db, actor, {
        type: 'modification',
        targetPersonId: id,
        requestData: input,
      })
      return reply.status(202).send(ticketResult(ticket, duplicates))
    }
    const person = await updatePersonnel(db, actor, id, input)
    return directResult(person)
  })

  app.patch('/api/personnel/:id/email', async (request) => {
    const actor = await requireAnyCapability(auth, request, config, [
      'personnel.manage',
      'responsives.view',
      'provisional_access.view',
      'provisional_access.manage',
    ])
    const { id } = uuidParamSchema.parse(request.params)
    const input = personnelEmailUpdateSchema.parse(request.body)
    return updatePersonnelEmail(db, actor, id, input.email)
  })

  app.put('/api/personnel/:id/access', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    const input = personAccessUpdateSchema.strict().parse(request.body)
    if (actionModeFor(actor, 'personnel.manage') === 'ticket') {
      const { ticket, duplicates } = await createTicket(db, actor, {
        type: 'modification',
        targetPersonId: id,
        requestData: { access: input },
      })
      return reply.status(202).send(ticketResult(ticket, duplicates))
    }
    const person = await replacePersonAccess(db, actor, id, input)
    return directResult(person)
  })
}

async function registerPersonnelActions(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.post('/api/personnel/:id/block', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    if (actionModeFor(actor, 'personnel.manage') === 'ticket') {
      const { ticket, duplicates } = await createTicket(db, actor, {
        type: 'block',
        targetPersonId: id,
        requestData: {},
      })
      return reply.status(202).send(ticketResult(ticket, duplicates))
    }
    return directResult(await blockPersonnel(db, actor, id))
  })

  app.post('/api/personnel/:id/unblock', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return unblockPersonnel(db, actor, id)
  })

  app.post('/api/personnel/:id/terminate', async (request, reply) => {
    const actor = await requireActor(auth, request, config)
    const { id } = uuidParamSchema.parse(request.params)
    const { mediaAction } = terminateSchema.strict().parse(request.body)
    if (actionModeFor(actor, 'personnel.manage') === 'ticket') {
      const { ticket, duplicates } = await createTicket(db, actor, {
        type: 'termination',
        targetPersonId: id,
        requestData: { mediaAction },
      })
      return reply.status(202).send(ticketResult(ticket, duplicates))
    }
    return directResult(await terminatePersonnel(db, actor, id, mediaAction))
  })

  app.post('/api/personnel/:id/reactivate', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return reactivatePersonnel(db, actor, id)
  })
}

export async function registerPersonnelRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  await registerPersonnelImportRoutes(app, deps)
  await registerPersonnelReads(app, deps)
  await registerPersonnelWrites(app, deps)
  await registerPersonnelActions(app, deps)
}

import type { FastifyInstance } from 'fastify'

import { requireActor, requireAnyCapability } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { getInstanceSettings } from '../documents/settings.js'
import { resolveExportOptions } from '../exports/options.js'
import { ZIP_MIME } from '../exports/units.js'
import { exportFileName, XLSX_MIME } from '../exports/workbook.js'
import { uuidParamSchema } from '../http/pagination.js'
import { aggregateEntries } from './aggregate.js'
import { deleteEntry, createEntry, updateEntry } from './entry-write.js'
import { listEntries, loadEntries } from './entry-read.js'
import {
  buildProvisionalAccessExport,
  buildProvisionalAccessExportZip,
} from './export.js'
import { getProvisionalOptions, lookupRegistrationPersons } from './options.js'
import { listPasses, listPersonPasses } from './pass-read.js'
import { createPass, revokePass, scanPass } from './passes.js'
import {
  createProvisionalReason,
  deleteProvisionalReason,
  listProvisionalReasons,
  updateProvisionalReason,
} from './reasons.js'
import { verifyExternalVisit } from './visit-verification.js'
import {
  provisionalEntryCreateSchema,
  provisionalEntryListQuerySchema,
  provisionalEntryUpdateSchema,
  provisionalPersonLookupSchema,
  provisionalReasonCreateSchema,
  provisionalReasonUpdateSchema,
  temporaryPassCreateSchema,
  temporaryPassScanSchema,
  visitVerifySchema,
} from './schemas.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

const MODULE_READ = [
  'provisional_access.view',
  'provisional_access.register',
  'provisional_access.manage',
] as const

async function registerReasonRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  const { db, auth, config } = deps
  app.get('/api/provisional-access/reasons', async (request) => {
    await requireAnyCapability(auth, request, config, [
      ...MODULE_READ,
      'catalogs.view',
      'catalogs.manage',
    ])
    return { items: await listProvisionalReasons(db) }
  })
  app.post('/api/provisional-access/reasons', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const input = provisionalReasonCreateSchema.parse(request.body)
    return reply
      .status(201)
      .send(await createProvisionalReason(db, actor, input))
  })
  app.patch('/api/provisional-access/reasons/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const input = provisionalReasonUpdateSchema.parse(request.body)
    return updateProvisionalReason(db, actor, id, input)
  })
  app.delete('/api/provisional-access/reasons/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteProvisionalReason(db, actor, id)
    return reply.status(204).send()
  })
}

async function registerEntryReadRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  const { db, auth, config } = deps
  app.get('/api/provisional-access/entries', async (request) => {
    const actor = await requireActor(
      auth,
      request,
      config,
      'provisional_access.view',
    )
    const query = provisionalEntryListQuerySchema.parse(request.query)
    return listEntries(db, actor, query)
  })
  app.get('/api/provisional-access/entries/export', async (request, reply) => {
    const actor = await requireActor(
      auth,
      request,
      config,
      'provisional_access.view',
    )
    const options = resolveExportOptions(request.query)
    const query = provisionalEntryListQuerySchema.parse(request.query)
    if (options.zip) {
      const buffer = await buildProvisionalAccessExportZip(db, actor, query)
      return reply
        .header('content-type', ZIP_MIME)
        .header(
          'content-disposition',
          `attachment; filename="${exportFileName('Acceso_Provisional_Por_Unidad', 'zip')}"`,
        )
        .send(buffer)
    }
    const buffer = await buildProvisionalAccessExport(db, actor, query)
    return reply
      .header('content-type', XLSX_MIME)
      .header(
        'content-disposition',
        `attachment; filename="${exportFileName('Acceso_Provisional_Nexa')}"`,
      )
      .send(buffer)
  })
  app.get('/api/provisional-access/metrics', async (request) => {
    const actor = await requireActor(
      auth,
      request,
      config,
      'provisional_access.view',
    )
    const query = provisionalEntryListQuerySchema.parse(request.query)
    const [entries, settings] = await Promise.all([
      loadEntries(db, actor, query),
      getInstanceSettings(db),
    ])
    return aggregateEntries(entries, settings.timezone)
  })
}

async function registerEntryWriteRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  const { db, auth, config } = deps
  app.post('/api/provisional-access/entries', async (request, reply) => {
    const actor = await requireActor(
      auth,
      request,
      config,
      'provisional_access.register',
    )
    const input = provisionalEntryCreateSchema.parse(request.body)
    return reply.status(201).send(await createEntry(db, actor, input))
  })
  app.patch('/api/provisional-access/entries/:id', async (request) => {
    const actor = await requireActor(
      auth,
      request,
      config,
      'provisional_access.manage',
    )
    const { id } = uuidParamSchema.parse(request.params)
    const input = provisionalEntryUpdateSchema.parse(request.body)
    return updateEntry(db, actor, id, input)
  })
  app.delete('/api/provisional-access/entries/:id', async (request, reply) => {
    const actor = await requireActor(
      auth,
      request,
      config,
      'provisional_access.manage',
    )
    const { id } = uuidParamSchema.parse(request.params)
    await deleteEntry(db, actor, id)
    return reply.status(204).send()
  })
}

async function registerModuleOptionsRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  const { db, auth, config } = deps
  app.get('/api/provisional-access/options', async (request) => {
    const actor = await requireAnyCapability(auth, request, config, [
      ...MODULE_READ,
    ])
    return getProvisionalOptions(db, actor)
  })
  app.get('/api/provisional-access/persons', async (request) => {
    const actor = await requireAnyCapability(auth, request, config, [
      ...MODULE_READ,
    ])
    const query = provisionalPersonLookupSchema.parse(request.query)
    return { items: await lookupRegistrationPersons(db, actor, query) }
  })
}

async function registerPassRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  const { db, auth, config } = deps
  app.get('/api/provisional-access/passes', async (request) => {
    const actor = await requireActor(
      auth,
      request,
      config,
      'provisional_access.view',
    )
    return { items: await listPasses(db, actor) }
  })
  app.get('/api/provisional-access/passes/person/:id', async (request) => {
    const actor = await requireAnyCapability(auth, request, config, [
      'provisional_access.view',
      'provisional_access.manage',
    ])
    const { id } = uuidParamSchema.parse(request.params)
    return { items: await listPersonPasses(db, actor, id) }
  })
  app.post('/api/provisional-access/passes', async (request, reply) => {
    const actor = await requireActor(
      auth,
      request,
      config,
      'provisional_access.manage',
    )
    const input = temporaryPassCreateSchema.parse(request.body)
    return reply.status(201).send(await createPass(db, actor, input))
  })
  app.delete('/api/provisional-access/passes/:id', async (request, reply) => {
    const actor = await requireActor(
      auth,
      request,
      config,
      'provisional_access.manage',
    )
    const { id } = uuidParamSchema.parse(request.params)
    await revokePass(db, actor, id)
    return reply.status(204).send()
  })
  app.post('/api/provisional-access/passes/scan', async (request, reply) => {
    const actor = await requireActor(
      auth,
      request,
      config,
      'provisional_access.register',
    )
    const input = temporaryPassScanSchema.parse(request.body)
    return reply.status(201).send(await scanPass(db, actor, input))
  })
}

async function registerVisitRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  const { auth, config } = deps
  app.post('/api/provisional-access/visits/verify', async (request) => {
    await requireActor(auth, request, config, 'provisional_access.register')
    const input = visitVerifySchema.parse(request.body)
    return verifyExternalVisit(input.folio)
  })
}

export async function registerProvisionalAccessRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  await registerReasonRoutes(app, deps)
  await registerModuleOptionsRoutes(app, deps)
  await registerEntryReadRoutes(app, deps)
  await registerEntryWriteRoutes(app, deps)
  await registerPassRoutes(app, deps)
  await registerVisitRoutes(app, deps)
}

import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { uuidParamSchema } from '../http/pagination.js'
import {
  createLocationNode,
  deleteLocationNode,
  listLocationNodes,
  updateLocationNode,
} from './location.js'
import {
  createLocationType,
  deleteLocationType,
  listLocationTypes,
  updateLocationType,
} from './location-types.js'
import {
  createOrgUnit,
  deleteOrgUnit,
  listOrgUnits,
  updateOrgUnit,
} from './organization.js'
import {
  createOrgType,
  deleteOrgType,
  listOrgTypes,
  updateOrgType,
} from './organization-types.js'
import {
  locationNodeCreateSchema,
  locationNodeUpdateSchema,
  locationTypeCreateSchema,
  locationTypeUpdateSchema,
  orgTypeCreateSchema,
  orgTypeUpdateSchema,
  orgUnitCreateSchema,
  orgUnitUpdateSchema,
} from './schemas.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

async function registerLocationTypeRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
) {
  const { db, auth, config } = deps

  app.get('/api/location-node-types', async (request) => {
    await requireActor(auth, request, config, 'catalogs.view')
    return { items: await listLocationTypes(db) }
  })

  app.post('/api/location-node-types', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const input = locationTypeCreateSchema.parse(request.body)
    return reply.status(201).send(await createLocationType(db, actor, input))
  })

  app.patch('/api/location-node-types/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return updateLocationType(
      db,
      actor,
      id,
      locationTypeUpdateSchema.parse(request.body),
    )
  })

  app.delete('/api/location-node-types/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteLocationType(db, actor, id)
    return reply.status(204).send()
  })
}

async function registerLocationNodeRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
) {
  const { db, auth, config } = deps

  app.get('/api/location-nodes', async (request) => {
    const actor = await requireActor(auth, request, config, 'structure.view')
    return { items: await listLocationNodes(db, actor) }
  })

  app.post('/api/location-nodes', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const input = locationNodeCreateSchema.parse(request.body)
    return reply.status(201).send(await createLocationNode(db, actor, input))
  })

  app.patch('/api/location-nodes/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const input = locationNodeUpdateSchema.parse(request.body)
    return updateLocationNode(db, actor, id, input)
  })

  app.delete('/api/location-nodes/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteLocationNode(db, actor, id)
    return reply.status(204).send()
  })
}

async function registerOrgTypeRoutes(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/organizational-unit-types', async (request) => {
    await requireActor(auth, request, config, 'catalogs.view')
    return { items: await listOrgTypes(db) }
  })

  app.post('/api/organizational-unit-types', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const input = orgTypeCreateSchema.parse(request.body)
    return reply.status(201).send(await createOrgType(db, actor, input))
  })

  app.patch('/api/organizational-unit-types/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return updateOrgType(db, actor, id, orgTypeUpdateSchema.parse(request.body))
  })

  app.delete('/api/organizational-unit-types/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteOrgType(db, actor, id)
    return reply.status(204).send()
  })
}

async function registerOrgUnitRoutes(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/organizational-units', async (request) => {
    const actor = await requireActor(auth, request, config, 'structure.view')
    return { items: await listOrgUnits(db, actor) }
  })

  app.post('/api/organizational-units', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const input = orgUnitCreateSchema.parse(request.body)
    return reply.status(201).send(await createOrgUnit(db, actor, input))
  })

  app.patch('/api/organizational-units/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return updateOrgUnit(db, actor, id, orgUnitUpdateSchema.parse(request.body))
  })

  app.delete('/api/organizational-units/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteOrgUnit(db, actor, id)
    return reply.status(204).send()
  })
}

export async function registerStructureRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  await registerLocationTypeRoutes(app, deps)
  await registerLocationNodeRoutes(app, deps)
  await registerOrgTypeRoutes(app, deps)
  await registerOrgUnitRoutes(app, deps)
}

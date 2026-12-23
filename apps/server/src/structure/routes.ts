import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { uuidParamSchema } from '../http/pagination.js'
import {
  createBuilding,
  deleteBuilding,
  listBuildings,
  listLocationNodes,
  updateBuilding,
} from './buildings.js'
import {
  createFloor,
  createSpecialAccess,
  deleteFloor,
  deleteSpecialAccess,
  updateFloor,
  updateSpecialAccess,
} from './children.js'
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
  createSchedule,
  deleteSchedule,
  listSchedules,
  updateSchedule,
} from './schedules.js'
import {
  buildingCreateSchema,
  buildingUpdateSchema,
  floorCreateSchema,
  floorUpdateSchema,
  orgTypeCreateSchema,
  orgTypeUpdateSchema,
  orgUnitCreateSchema,
  orgUnitUpdateSchema,
  scheduleCreateSchema,
  scheduleUpdateSchema,
} from './schemas.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

async function registerBuildingRoutes(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/location-nodes', async (request) => {
    const actor = await requireActor(auth, request, config, 'structure.view')
    return { items: await listLocationNodes(db, actor) }
  })

  app.get('/api/buildings', async (request) => {
    const actor = await requireActor(auth, request, config, 'structure.view')
    return { items: await listBuildings(db, actor) }
  })

  app.post('/api/buildings', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const input = buildingCreateSchema.parse(request.body)
    return reply.status(201).send(await createBuilding(db, actor, input))
  })

  app.patch('/api/buildings/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return updateBuilding(
      db,
      actor,
      id,
      buildingUpdateSchema.parse(request.body),
    )
  })

  app.delete('/api/buildings/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteBuilding(db, actor, id)
    return reply.status(204).send()
  })
}

async function registerChildRoutes(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.post('/api/floors', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const input = floorCreateSchema.parse(request.body)
    return reply.status(201).send(await createFloor(db, actor, input))
  })

  app.patch('/api/floors/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return updateFloor(db, actor, id, floorUpdateSchema.parse(request.body))
  })

  app.delete('/api/floors/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteFloor(db, actor, id)
    return reply.status(204).send()
  })

  app.post('/api/special-accesses', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const input = floorCreateSchema.parse(request.body)
    return reply.status(201).send(await createSpecialAccess(db, actor, input))
  })

  app.patch('/api/special-accesses/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return updateSpecialAccess(
      db,
      actor,
      id,
      floorUpdateSchema.parse(request.body),
    )
  })

  app.delete('/api/special-accesses/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteSpecialAccess(db, actor, id)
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

async function registerScheduleRoutes(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/schedules', async (request) => {
    await requireActor(auth, request, config, 'structure.view')
    return { items: await listSchedules(db) }
  })

  app.post('/api/schedules', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const input = scheduleCreateSchema.parse(request.body)
    return reply.status(201).send(await createSchedule(db, actor, input))
  })

  app.patch('/api/schedules/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return updateSchedule(
      db,
      actor,
      id,
      scheduleUpdateSchema.parse(request.body),
    )
  })

  app.delete('/api/schedules/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteSchedule(db, actor, id)
    return reply.status(204).send()
  })
}

export async function registerStructureRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  await registerBuildingRoutes(app, deps)
  await registerChildRoutes(app, deps)
  await registerOrgTypeRoutes(app, deps)
  await registerOrgUnitRoutes(app, deps)
  await registerScheduleRoutes(app, deps)
}

import type { FastifyInstance } from 'fastify'

import { requireActor, requireAnyCapability } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { uuidParamSchema } from '../http/pagination.js'
import { listMediaTypes } from '../media/types.js'
import { reorderSchema } from '../ordering.js'
import {
  createBuilding,
  deleteBuilding,
  listBuildings,
  listLocationNodes,
  reorderBuildings,
  updateBuilding,
} from './buildings.js'
import {
  createFloor,
  createSpecialAccess,
  deleteFloor,
  deleteSpecialAccess,
  reorderFloors,
  reorderSpecialAccesses,
  updateFloor,
  updateSpecialAccess,
} from './children.js'
import {
  createOrgUnit,
  deleteOrgUnit,
  listOrgUnits,
  reorderOrgUnits,
  updateOrgUnit,
} from './organization.js'
import {
  createSchedule,
  deleteSchedule,
  listSchedules,
  reorderSchedules,
  updateSchedule,
} from './schedules.js'
import {
  buildingCreateSchema,
  buildingUpdateSchema,
  floorCreateSchema,
  floorUpdateSchema,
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

const STRUCTURE_READ_CAPABILITIES = [
  'structure.view',
  'personnel.view',
  'media.view',
  'tickets.create',
  'tickets.attend',
  'provisional_access.view',
  'provisional_access.register',
  'provisional_access.manage',
] as const

const LOCATION_READ_CAPABILITIES = [
  ...STRUCTURE_READ_CAPABILITIES,
  'tickets.view',
] as const

async function registerBuildingRoutes(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/location-nodes', async (request) => {
    const actor = await requireAnyCapability(auth, request, config, [
      ...LOCATION_READ_CAPABILITIES,
    ])
    return { items: await listLocationNodes(db, actor) }
  })

  app.get('/api/buildings', async (request) => {
    const actor = await requireAnyCapability(auth, request, config, [
      ...LOCATION_READ_CAPABILITIES,
    ])
    return { items: await listBuildings(db, actor) }
  })

  app.get('/api/structure/media-type-options', async (request) => {
    const actor = await requireAnyCapability(auth, request, config, [
      'structure.view',
      'structure.manage',
      'catalogs.view',
      'catalogs.manage',
    ])
    const types = await listMediaTypes(db, actor)
    return {
      items: types.map((type) => ({
        id: type.id,
        name: type.name,
        isActive: type.isActive,
        buildingIds: type.buildingIds,
      })),
    }
  })

  app.post('/api/buildings', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const input = buildingCreateSchema.parse(request.body)
    return reply.status(201).send(await createBuilding(db, actor, input))
  })

  app.patch('/api/buildings/order', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    await reorderBuildings(db, actor, reorderSchema.parse(request.body))
    return reply.status(204).send()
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

  app.patch('/api/floors/order', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    await reorderFloors(db, actor, reorderSchema.parse(request.body))
    return reply.status(204).send()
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

  app.patch('/api/special-accesses/order', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    await reorderSpecialAccesses(db, actor, reorderSchema.parse(request.body))
    return reply.status(204).send()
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

async function registerOrgUnitRoutes(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/organizational-units', async (request) => {
    const actor = await requireAnyCapability(auth, request, config, [
      ...LOCATION_READ_CAPABILITIES,
    ])
    return { items: await listOrgUnits(db, actor) }
  })

  app.post('/api/organizational-units', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    const input = orgUnitCreateSchema.parse(request.body)
    return reply.status(201).send(await createOrgUnit(db, actor, input))
  })

  app.patch('/api/organizational-units/order', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'structure.manage')
    await reorderOrgUnits(db, actor, reorderSchema.parse(request.body))
    return reply.status(204).send()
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
    await requireAnyCapability(auth, request, config, [
      ...STRUCTURE_READ_CAPABILITIES,
    ])
    return { items: await listSchedules(db) }
  })

  app.post('/api/schedules', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    const input = scheduleCreateSchema.parse(request.body)
    return reply.status(201).send(await createSchedule(db, actor, input))
  })

  app.patch('/api/schedules/order', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'catalogs.manage')
    await reorderSchedules(db, actor, reorderSchema.parse(request.body))
    return reply.status(204).send()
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
  await registerOrgUnitRoutes(app, deps)
  await registerScheduleRoutes(app, deps)
}

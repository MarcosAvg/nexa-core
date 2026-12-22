import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { uuidParamSchema } from '../http/pagination.js'
import { listMediaTypes } from '../media/types.js'
import { listBuildings } from '../structure/buildings.js'
import { replacePersonAccess } from './access-actions.js'
import {
  blockPersonnel,
  createPersonnel,
  getPersonnel,
  listPersonnel,
  reactivatePersonnel,
  terminatePersonnel,
  unblockPersonnel,
  updatePersonnel,
} from './service.js'
import {
  personAccessUpdateSchema,
  personnelCreateSchema,
  personnelListQuerySchema,
  personnelUpdateSchema,
  terminateSchema,
} from './schemas.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

async function registerPersonnelCrud(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/personnel', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    return listPersonnel(
      db,
      actor,
      personnelListQuerySchema.parse(request.query),
    )
  })

  app.get('/api/personnel/access-options', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    const [buildings, mediaTypes] = await Promise.all([
      listBuildings(db, actor),
      listMediaTypes(db),
    ])
    return {
      buildings,
      mediaTypes: mediaTypes.filter((type) => type.isActive),
    }
  })

  app.get('/api/personnel/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    const { id } = uuidParamSchema.parse(request.params)
    return getPersonnel(db, actor, id)
  })

  app.post('/api/personnel', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'personnel.manage')
    const input = personnelCreateSchema.parse(request.body)
    return reply.status(201).send(await createPersonnel(db, actor, input))
  })

  app.patch('/api/personnel/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const input = personnelUpdateSchema.parse(request.body)
    return updatePersonnel(db, actor, id, input)
  })

  app.put('/api/personnel/:id/access', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const { floorAccess, specialAccessIds } = personAccessUpdateSchema.parse(
      request.body,
    )
    return replacePersonAccess(db, actor, id, {
      floorAccess,
      specialAccessIds,
    })
  })
}

async function registerPersonnelActions(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.post('/api/personnel/:id/block', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return blockPersonnel(db, actor, id)
  })

  app.post('/api/personnel/:id/unblock', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.manage')
    const { id } = uuidParamSchema.parse(request.params)
    return unblockPersonnel(db, actor, id)
  })

  app.post('/api/personnel/:id/terminate', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const { mediaAction } = terminateSchema.parse(request.body)
    return terminatePersonnel(db, actor, id, mediaAction)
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
  await registerPersonnelCrud(app, deps)
  await registerPersonnelActions(app, deps)
}

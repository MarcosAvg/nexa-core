import type { FastifyInstance } from 'fastify'

import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { paginationSchema, uuidParamSchema } from '../http/pagination.js'
import { requireActor } from './guards.js'
import {
  createRole,
  deleteRole,
  getRole,
  listCapabilities,
  listRoles,
  updateRole,
} from './roles.js'
import {
  roleCreateSchema,
  roleUpdateSchema,
  scopeReplaceSchema,
  userCreateSchema,
  userUpdateSchema,
  usersQuerySchema,
} from './schemas.js'
import { getUserScope, replaceUserScope } from './user-scope.js'
import { deleteUser } from './user-delete.js'
import { createUser, getUser, listUsers, updateUser } from './users.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

async function registerRoleRoutes(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/capabilities', async (request) => {
    await requireActor(auth, request, config, 'roles.view')
    return { items: await listCapabilities(db) }
  })

  app.get('/api/roles', async (request) => {
    await requireActor(auth, request, config, 'roles.view')
    return listRoles(db, paginationSchema.parse(request.query))
  })

  app.get('/api/roles/:id', async (request) => {
    await requireActor(auth, request, config, 'roles.view')
    const { id } = uuidParamSchema.parse(request.params)
    return getRole(db, id)
  })

  app.post('/api/roles', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'roles.manage')
    const input = roleCreateSchema.parse(request.body)
    return reply.status(201).send(await createRole(db, actor, input))
  })

  app.patch('/api/roles/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'roles.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const input = roleUpdateSchema.parse(request.body)
    return updateRole(db, actor, id, input)
  })

  app.delete('/api/roles/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'roles.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteRole(db, actor, id)
    return reply.status(204).send()
  })
}

async function registerUserRoutes(app: FastifyInstance, deps: RouteDeps) {
  const { db, auth, config } = deps

  app.get('/api/users', async (request) => {
    await requireActor(auth, request, config, 'users.view')
    return listUsers(db, usersQuerySchema.parse(request.query))
  })

  app.get('/api/users/:id', async (request) => {
    await requireActor(auth, request, config, 'users.view')
    const { id } = uuidParamSchema.parse(request.params)
    return getUser(db, id)
  })

  app.post('/api/users', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'users.manage')
    const input = userCreateSchema(config.PASSWORD_MIN_LENGTH).parse(
      request.body,
    )
    return reply.status(201).send(await createUser(db, actor, input))
  })

  app.patch('/api/users/:id', async (request) => {
    const actor = await requireActor(auth, request, config, 'users.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const input = userUpdateSchema(config.PASSWORD_MIN_LENGTH).parse(
      request.body,
    )
    return updateUser(db, actor, id, input)
  })

  app.delete('/api/users/:id', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'users.manage')
    const { id } = uuidParamSchema.parse(request.params)
    await deleteUser(db, actor, id)
    return reply.status(204).send()
  })

  app.get('/api/users/:id/scope', async (request) => {
    await requireActor(auth, request, config, 'users.view')
    const { id } = uuidParamSchema.parse(request.params)
    return getUserScope(db, id)
  })

  app.put('/api/users/:id/scope', async (request) => {
    const actor = await requireActor(auth, request, config, 'users.manage')
    const { id } = uuidParamSchema.parse(request.params)
    const input = scopeReplaceSchema.parse(request.body)
    return replaceUserScope(db, actor, id, input.entries)
  })
}

export async function registerAuthorizationRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  await registerRoleRoutes(app, deps)
  await registerUserRoutes(app, deps)
}

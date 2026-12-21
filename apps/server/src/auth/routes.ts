import cookie from '@fastify/cookie'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

import type { AppConfig } from '../config.js'
import { AppError } from '../http/errors.js'
import {
  clearSessionCookie,
  getSessionToken,
  setSessionCookie,
} from './cookies.js'
import { loginSchema, setupSchema } from './schemas.js'
import type { AuthResult, AuthService } from './service.js'
import type { SessionContext } from './sessions.js'

function sessionContext(request: FastifyRequest): SessionContext {
  return {
    ip: request.ip,
    userAgent: request.headers['user-agent'] ?? null,
  }
}

function sendAuthResult(
  reply: FastifyReply,
  result: AuthResult,
  config: AppConfig,
  statusCode = 200,
) {
  setSessionCookie(reply, result.token, config)
  return reply.status(statusCode).send({ user: result.actor })
}

async function requireActor(
  auth: AuthService,
  request: FastifyRequest,
  config: AppConfig,
) {
  const token = getSessionToken(request, config)
  if (!token) {
    throw new AppError(401, 'unauthenticated', 'Sesión no válida')
  }
  const actor = await auth.resolveSession(token)
  if (!actor) {
    throw new AppError(401, 'unauthenticated', 'Sesión no válida')
  }
  return actor
}

export async function registerAuthRoutes(
  app: FastifyInstance,
  auth: AuthService,
  config: AppConfig,
): Promise<void> {
  await app.register(cookie)

  app.get('/api/setup/status', async () => auth.setupStatus())

  app.post('/api/setup', async (request, reply) => {
    const body = setupSchema(config.PASSWORD_MIN_LENGTH).parse(request.body)
    const result = await auth.setup(body, config)
    return sendAuthResult(reply, result, config, 201)
  })

  app.post('/api/auth/login', async (request, reply) => {
    const body = loginSchema.parse(request.body)
    const result = await auth.login(body, sessionContext(request))
    return sendAuthResult(reply, result, config)
  })

  app.post('/api/auth/logout', async (request, reply) => {
    await auth.logout(getSessionToken(request, config))
    clearSessionCookie(reply, config)
    return reply.status(204).send()
  })

  app.get('/api/auth/me', async (request) => {
    const actor = await requireActor(auth, request, config)
    return { user: actor }
  })
}

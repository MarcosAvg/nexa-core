import type { FastifyRequest } from 'fastify'

import { getSessionToken } from '../auth/cookies.js'
import type { Actor } from '../auth/authorization.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import { AppError } from '../http/errors.js'
import type { Capability } from './capabilities.js'

function assertCapability(actor: Actor, capability: Capability): void {
  if (!actor.capabilities.includes(capability)) {
    throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
  }
}

export async function requireActor(
  auth: AuthService,
  request: FastifyRequest,
  config: AppConfig,
  capability?: Capability,
): Promise<Actor> {
  const token = getSessionToken(request, config)
  if (!token) {
    throw new AppError(401, 'unauthenticated', 'Sesión no válida')
  }
  const actor = await auth.resolveSession(token)
  if (!actor) {
    throw new AppError(401, 'unauthenticated', 'Sesión no válida')
  }
  if (capability) assertCapability(actor, capability)
  return actor
}

export async function requireAnyCapability(
  auth: AuthService,
  request: FastifyRequest,
  config: AppConfig,
  capabilities: Capability[],
): Promise<Actor> {
  const actor = await requireActor(auth, request, config)
  if (
    !capabilities.some((capability) => actor.capabilities.includes(capability))
  ) {
    throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
  }
  return actor
}

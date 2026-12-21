import type { FastifyInstance } from 'fastify'

import { AppError } from './errors.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Cookie-authenticated mutations must come from the same public origin when a
 * browser supplies an Origin header. Non-browser clients without Origin are
 * allowed and still require a valid session cookie.
 */
export function registerOriginGuard(app: FastifyInstance): void {
  app.addHook('onRequest', async (request) => {
    if (SAFE_METHODS.has(request.method)) return
    const origin = request.headers.origin
    if (!origin) return

    let originHost: string
    try {
      originHost = new URL(origin).host
    } catch {
      throw new AppError(403, 'forbidden_origin', 'Origen no permitido')
    }

    if (originHost !== request.headers.host) {
      throw new AppError(403, 'forbidden_origin', 'Origen no permitido')
    }
  })
}

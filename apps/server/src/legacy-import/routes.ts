import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import type { FileStore } from '../files/store.js'
import { AppError } from '../http/errors.js'
import { diagnose, listConflicts, resolveConflicts } from './diagnose.js'
import { createSnapshot, testSourceConnection } from './snapshot.js'
import { finishImport, IMPORT_STEPS, runImportStep } from './steps.js'
import { getState, loadStepRuns, requireSnapshot } from './store.js'

type Deps = {
  db: Database
  files: FileStore
  auth: AuthService
  config: AppConfig
}

const resolveSchema = z
  .object({
    ids: z.array(z.string().uuid()).optional(),
    all: z.boolean().optional(),
    action: z.enum(['resolve', 'skip']),
    resolution: z.record(z.string(), z.string()).optional(),
  })
  .strict()

const stepSchema = z.object({
  step: z.enum(IMPORT_STEPS),
})

async function requireLegacyActor(
  deps: Deps,
  request: Parameters<typeof requireActor>[1],
) {
  const actor = await requireActor(
    deps.auth,
    request,
    deps.config,
    'legacy_import.manage',
  )
  if (!actor.hasGlobalScope) {
    throw new AppError(403, 'forbidden', 'Se requiere alcance global')
  }
  return actor
}

function sourceUrl(config: AppConfig): string {
  if (!config.LEGACY_DATABASE_URL) {
    throw new AppError(
      409,
      'source_not_configured',
      'Configura LEGACY_DATABASE_URL en el servidor para conectar el origen',
    )
  }
  return config.LEGACY_DATABASE_URL
}

async function statusDto(db: Database) {
  const state = await getState(db)
  const runs = await loadStepRuns(db)
  const pending = await db.execute(sql`
    select count(*)::int as count from legacy_import.conflicts
    where status = 'pending'
  `)
  return {
    configured: Boolean(process.env.LEGACY_DATABASE_URL),
    state,
    steps: runs,
    pendingConflicts:
      (pending.rows[0] as { count: number } | undefined)?.count ?? 0,
  }
}

export async function registerLegacyImportRoutes(
  app: FastifyInstance,
  deps: Deps,
): Promise<void> {
  const { db, files, config } = deps

  app.get('/api/legacy-import/status', async (request) => {
    await requireLegacyActor(deps, request)
    const dto = await statusDto(db)
    return { ...dto, configured: Boolean(config.LEGACY_DATABASE_URL) }
  })

  app.post('/api/legacy-import/connection/test', async (request) => {
    await requireLegacyActor(deps, request)
    return testSourceConnection(sourceUrl(config))
  })

  app.post('/api/legacy-import/snapshot', async (request) => {
    const actor = await requireLegacyActor(deps, request)
    return createSnapshot(db, actor, sourceUrl(config))
  })

  app.post('/api/legacy-import/diagnose', async (request) => {
    const actor = await requireLegacyActor(deps, request)
    return diagnose(db, actor)
  })

  app.get('/api/legacy-import/conflicts', async (request) => {
    await requireLegacyActor(deps, request)
    const query = request.query as { status?: string }
    return { items: await listConflicts(db, query.status) }
  })

  app.post('/api/legacy-import/conflicts/resolve', async (request) => {
    const actor = await requireLegacyActor(deps, request)
    const input = resolveSchema.parse(request.body)
    return resolveConflicts(db, actor, input)
  })

  app.post('/api/legacy-import/steps/:step/run', async (request) => {
    const actor = await requireLegacyActor(deps, request)
    const { step } = stepSchema.parse(request.params)
    await requireSnapshot(db)
    return runImportStep(db, files, actor, step)
  })

  app.post('/api/legacy-import/finish', async (request) => {
    const actor = await requireLegacyActor(deps, request)
    return finishImport(db, actor)
  })
}

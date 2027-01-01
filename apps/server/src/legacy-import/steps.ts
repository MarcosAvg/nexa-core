import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import type { FileStore } from '../files/store.js'
import { AppError } from '../http/errors.js'
import { importAccounts } from './accounts.js'
import { importCatalogs } from './catalogs.js'
import { importDocuments } from './documents.js'
import { importMedia } from './media.js'
import { importPersonnel } from './personnel.js'
import { importTickets } from './tickets.js'
import {
  ensureNotCompleted,
  getState,
  loadRows,
  loadStepRuns,
  markStep,
  recordImportAudit,
  requireSnapshot,
  setState,
  withStep,
} from './store.js'
import { buildValidationReport } from './validation.js'

export const IMPORT_STEPS = [
  'catalogs',
  'accounts',
  'personnel',
  'media',
  'documents',
  'tickets',
  'validate',
] as const

export type ImportStep = (typeof IMPORT_STEPS)[number]

async function totalFor(db: Executor, step: ImportStep): Promise<number> {
  if (step === 'catalogs') return 8
  if (step === 'accounts') return (await loadRows(db, 'profiles')).length
  if (step === 'personnel') return (await loadRows(db, 'personnel')).length
  if (step === 'media') return (await loadRows(db, 'access_media')).length
  if (step === 'documents') {
    return (await loadRows(db, 'signed_documents')).length
  }
  if (step === 'tickets') {
    return (await loadRows(db, 'tickets')).filter(
      (row) => String(row.type ?? '') !== 'Firma Responsiva',
    ).length
  }
  return 1
}

async function runAccountStep(db: Database, actor: Actor) {
  await db.transaction(async (tx) => {
    await markStep(tx, 'accounts', {
      status: 'running',
      startedAt: true,
      total: 6,
    })
  })
  try {
    const output = await db.transaction(async (tx) => {
      await setState(tx, { status: 'importing' })
      const result = await importAccounts(tx)
      await markStep(tx, 'accounts', {
        status: 'completed',
        processed: result.processed,
        total: result.processed,
        details: result.details,
        finishedAt: true,
      })
      await recordImportAudit(tx, actor, 'accounts', result.details)
      return result
    })
    return {
      step: 'accounts',
      processed: output.processed,
      details: output.details,
      accounts: output.accounts,
    }
  } catch (error) {
    await db.transaction(async (tx) => {
      await markStep(tx, 'accounts', { status: 'failed', finishedAt: true })
    })
    throw error
  }
}

export async function runImportStep(
  db: Database,
  files: FileStore,
  actor: Actor,
  step: ImportStep,
): Promise<Record<string, unknown>> {
  await requireSnapshot(db)
  await ensureNotCompleted(db)
  if (step === 'accounts') {
    return runAccountStep(db, actor)
  }
  const total = await totalFor(db, step)
  const output = await withStep(db, step, total, async (tx) => {
    await setState(tx, { status: 'importing' })
    const result =
      step === 'catalogs'
        ? await importCatalogs(tx, files)
        : step === 'personnel'
          ? await importPersonnel(tx)
          : step === 'media'
            ? await importMedia(tx)
            : step === 'documents'
              ? await importDocuments(tx, actor, files)
              : step === 'tickets'
                ? await importTickets(tx, actor)
                : await (async () => {
                    const report = await buildValidationReport(tx)
                    await setState(tx, { report })
                    return {
                      processed: 1,
                      details: report as unknown as Record<string, unknown>,
                    }
                  })()
    await recordImportAudit(tx, actor, step, result.details)
    return result
  })
  return { step, ...output }
}

export async function finishImport(
  db: Database,
  actor: Actor,
): Promise<Record<string, unknown>> {
  await requireSnapshot(db)
  const state = await ensureNotCompleted(db)
  const runs = await loadStepRuns(db)
  const completed = new Set(
    runs.filter((run) => run.status === 'completed').map((run) => run.step),
  )
  const missing = IMPORT_STEPS.filter((step) => !completed.has(step))
  if (missing.length > 0) {
    throw new AppError(
      409,
      'steps_pending',
      `Faltan pasos por completar: ${missing.join(', ')}`,
    )
  }
  const completedAt = new Date().toISOString()
  await db.transaction(async (tx) => {
    await setState(tx, {
      status: 'completed',
      completedAt,
      report: state.report,
    })
    await recordImportAudit(tx, actor, 'finish', { completedAt })
  })
  return { ...(await getState(db)), report: state.report }
}

import { apiFetch } from '@/lib/api-client'

export type LegacyImportState = {
  status: 'idle' | 'snapshot_ready' | 'importing' | 'completed'
  snapshotAt: string | null
  snapshotBy: string | null
  completedAt: string | null
  report: Record<string, unknown>
}

export type LegacyImportStepRun = {
  step: string
  status: string
  processed: number
  total: number
  details: Record<string, unknown>
}

export type ImportedAccount = {
  profileId: string
  email: string
  fullName: string
  roleName: string
  userId: string
  created: boolean
  temporaryPassword?: string
}

export function fetchLegacyStatus(): Promise<{
  configured: boolean
  state: LegacyImportState
  steps: LegacyImportStepRun[]
  pendingConflicts: number
}> {
  return apiFetch('/api/legacy-import/status')
}

export function testLegacyConnection(): Promise<{
  connected: boolean
  counts: Record<string, number>
}> {
  return apiFetch('/api/legacy-import/connection/test', { method: 'POST' })
}

export function createLegacySnapshot(): Promise<{
  counts: Record<string, number>
  snapshotAt: string
}> {
  return apiFetch('/api/legacy-import/snapshot', { method: 'POST' })
}

export function diagnoseLegacy(): Promise<{
  summary: Record<string, unknown>
  pendingConflicts: number
}> {
  return apiFetch('/api/legacy-import/diagnose', { method: 'POST' })
}

export type LegacyConflict = {
  id: string
  entityType: string
  sourceId: string
  code: string
  severity: string
  message: string
  context: Record<string, unknown>
  suggested: Record<string, unknown> | null
  resolution: Record<string, unknown> | null
  status: string
}

export function fetchLegacyConflicts(): Promise<{ items: LegacyConflict[] }> {
  return apiFetch('/api/legacy-import/conflicts')
}

export function resolveLegacyConflicts(input: {
  ids?: string[]
  all?: boolean
  action: 'resolve' | 'skip'
}): Promise<{ updated: number }> {
  return apiFetch('/api/legacy-import/conflicts/resolve', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function runLegacyStep(step: string): Promise<{
  step: string
  processed: number
  details: Record<string, unknown>
  accounts?: ImportedAccount[]
}> {
  return apiFetch(`/api/legacy-import/steps/${step}/run`, { method: 'POST' })
}

export function finishLegacyImport(): Promise<unknown> {
  return apiFetch('/api/legacy-import/finish', { method: 'POST' })
}

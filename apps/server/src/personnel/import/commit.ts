import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { AppError } from '../../http/errors.js'
import { createPersonnel } from '../service.js'
import type {
  PersonnelImportRowDto,
  PersonnelImportRowInput,
} from './analysis.js'
import { loadPersonnelImportAnalysis } from './preview.js'

export type PersonnelImportCommitRowResult = {
  key: string
  rowNumber: number
  status: 'created' | 'failed'
  personId?: string
  message?: string
}

export type PersonnelImportCommitResult = {
  created: number
  failed: number
  rows: PersonnelImportCommitRowResult[]
}

function rowNumberForKey(key: string): number {
  const value = Number(key.split(':')[1])
  return Number.isFinite(value) ? value : 0
}

function failedRow(
  key: string,
  rowNumber: number,
  message: string,
): PersonnelImportCommitRowResult {
  return { key, rowNumber, status: 'failed', message }
}

function firstErrorMessage(row: PersonnelImportRowDto): string {
  return (
    row.issues.find((item) => item.severity === 'error')?.message ??
    'La fila tiene errores'
  )
}

async function commitRow(input: {
  db: Database
  actor: Actor
  key: string
  row: PersonnelImportRowDto | undefined
  entry: PersonnelImportRowInput | undefined
}): Promise<PersonnelImportCommitRowResult> {
  const { db, actor, key, row, entry } = input
  if (!row) {
    return failedRow(
      key,
      rowNumberForKey(key),
      'Fila no encontrada en el archivo',
    )
  }
  if (row.status !== 'ready' || !entry) {
    return failedRow(key, row.rowNumber, firstErrorMessage(row))
  }
  try {
    const person = await createPersonnel(db, actor, entry.input)
    return {
      key,
      rowNumber: row.rowNumber,
      status: 'created',
      personId: person.id,
    }
  } catch (error) {
    if (error instanceof AppError) {
      return failedRow(key, row.rowNumber, error.message)
    }
    throw error
  }
}

export async function commitPersonnelImport(input: {
  db: Database
  actor: Actor
  fileName: string
  fileBase64: string
  selected: string[]
}): Promise<PersonnelImportCommitResult> {
  const analysis = await loadPersonnelImportAnalysis(input)
  const rowsByKey = new Map(analysis.rows.map((row) => [row.key, row]))
  const results: PersonnelImportCommitRowResult[] = []
  for (const key of [...new Set(input.selected)]) {
    results.push(
      await commitRow({
        db: input.db,
        actor: input.actor,
        key,
        row: rowsByKey.get(key),
        entry: analysis.inputs.get(key),
      }),
    )
  }
  return {
    created: results.filter((item) => item.status === 'created').length,
    failed: results.filter((item) => item.status === 'failed').length,
    rows: results,
  }
}

import type { TicketCreateInput } from '../schemas.js'
import type { AnalyzedImportRow } from './analyze-shared.js'
import { issue } from './analyze-shared.js'
import { normalizeLookup } from './resolve.js'

function creationKeys(input: TicketCreateInput): string[] {
  const data = input.requestData ?? {}
  const keys: string[] = []
  const email = typeof data.email === 'string' ? data.email.trim() : ''
  if (email) keys.push(`creation:email:${email.toLowerCase()}`)
  const first = typeof data.firstName === 'string' ? data.firstName : ''
  const last = typeof data.lastName === 'string' ? data.lastName : ''
  if (first.trim() && last.trim()) {
    keys.push(
      `creation:name:${normalizeLookup(first)}|${normalizeLookup(last)}`,
    )
  }
  return keys
}

function targetKey(input: TicketCreateInput): string | null {
  if (input.targetPersonId) return `${input.type}:${input.targetPersonId}`
  if (input.targetMediaId) return `${input.type}:${input.targetMediaId}`
  return null
}

function assignmentKey(input: TicketCreateInput): string {
  const mediaTypeId = String(input.requestData?.mediaTypeId ?? '')
  return `assignment:${input.targetPersonId ?? ''}:${mediaTypeId}`
}

function replacementKey(input: TicketCreateInput): string {
  const oldMediaId = String(input.requestData?.oldMediaId ?? '')
  return `replacement:${input.targetPersonId ?? ''}:${oldMediaId}`
}

function keysFor(input: TicketCreateInput): string[] {
  if (input.type === 'creation') return creationKeys(input)
  if (input.type === 'assignment') return [assignmentKey(input)]
  if (input.type === 'replacement') return [replacementKey(input)]
  const key = targetKey(input)
  return key ? [key] : []
}

export function markFileDuplicates(rows: AnalyzedImportRow[]): void {
  const firstByKey = new Map<string, number>()
  for (const row of rows) {
    if (!row.input) continue
    if (row.dto.status === 'error' || row.dto.status === 'needs_resolution') {
      continue
    }
    const keys = keysFor(row.input)
    const firstRow = keys
      .map((key) => firstByKey.get(key))
      .find((value) => value !== undefined)
    if (firstRow !== undefined) {
      row.dto.issues.push(
        issue(
          'duplicate_in_file',
          'warning',
          `Duplicado con la fila ${firstRow} del archivo`,
        ),
      )
      if (row.dto.status === 'ready') row.dto.status = 'warning'
      continue
    }
    for (const key of keys) {
      if (!firstByKey.has(key)) firstByKey.set(key, row.dto.rowNumber)
    }
  }
}

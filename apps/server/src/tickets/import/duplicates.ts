import { similarPersonNames } from '../../personnel/name-match.js'
import type { TicketCreateInput } from '../schemas.js'
import type { AnalyzedImportRow } from './analyze-shared.js'
import { issue } from './analyze-shared.js'

type CreationName = {
  rowNumber: number
  firstName: string
  lastName: string
}

function creationKeys(input: TicketCreateInput): string[] {
  const data = input.requestData ?? {}
  const keys: string[] = []
  const email = typeof data.email === 'string' ? data.email.trim() : ''
  if (email) keys.push(`creation:email:${email.toLowerCase()}`)
  return keys
}

function creationName(input: TicketCreateInput): CreationName | null {
  if (input.type !== 'creation') return null
  const data = input.requestData ?? {}
  const firstName = typeof data.firstName === 'string' ? data.firstName : ''
  const lastName = typeof data.lastName === 'string' ? data.lastName : ''
  if (!firstName.trim() || !lastName.trim()) return null
  return { rowNumber: 0, firstName, lastName }
}

function similarNameRow(
  rows: CreationName[],
  input: CreationName | null,
): number | undefined {
  if (!input) return undefined
  return rows.find((row) => similarPersonNames(row, input))?.rowNumber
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

function isCandidate(
  row: AnalyzedImportRow,
): row is AnalyzedImportRow & { input: TicketCreateInput } {
  return (
    Boolean(row.input) &&
    row.dto.status !== 'error' &&
    row.dto.status !== 'needs_resolution'
  )
}

function firstDuplicateRow(
  input: TicketCreateInput,
  firstByKey: Map<string, number>,
  nameRows: CreationName[],
): number | undefined {
  const keys = keysFor(input)
  const keyRow = keys
    .map((key) => firstByKey.get(key))
    .find((value) => value !== undefined)
  return keyRow ?? similarNameRow(nameRows, creationName(input))
}

function registerRow(
  input: TicketCreateInput,
  rowNumber: number,
  firstByKey: Map<string, number>,
  nameRows: CreationName[],
): void {
  for (const key of keysFor(input)) {
    if (!firstByKey.has(key)) firstByKey.set(key, rowNumber)
  }
  const name = creationName(input)
  if (name) nameRows.push({ ...name, rowNumber })
}

export function markFileDuplicates(rows: AnalyzedImportRow[]): void {
  const firstByKey = new Map<string, number>()
  const nameRows: CreationName[] = []
  for (const row of rows) {
    if (!isCandidate(row)) continue
    const firstRow = firstDuplicateRow(row.input, firstByKey, nameRows)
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
    registerRow(row.input, row.dto.rowNumber, firstByKey, nameRows)
  }
}

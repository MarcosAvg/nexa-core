import { ZodError } from 'zod'

import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { AppError } from '../../http/errors.js'
import { findDuplicateTickets } from '../duplicates.js'
import type { TicketCreateInput } from '../schemas.js'
import type { DuplicateTicket } from '../shared.js'
import { prepareTicketForCreate } from '../validation.js'
import type { ImportCatalog } from './catalog.js'
import {
  buildSheetColumns,
  type ImportColumn,
  type ImportSheet,
} from './contract.js'
import type {
  ImportDecisions,
  ImportIssue,
  ImportPersonCandidate,
  ImportRowDto,
} from './dto.js'

export type AnalyzeContext = {
  db: Database
  actor: Actor
  catalog: ImportCatalog
  decisions: ImportDecisions
}

export type AnalyzedImportRow = {
  dto: ImportRowDto
  input: TicketCreateInput | null
}

export function rowKey(sheet: ImportSheet, rowNumber: number): string {
  return `${sheet}:${rowNumber}`
}

export function issue(
  code: string,
  severity: 'warning' | 'error',
  message: string,
): ImportIssue {
  return { code, severity, message }
}

export function columnsFor(
  ctx: AnalyzeContext,
  sheet: ImportSheet,
): ImportColumn[] {
  return buildSheetColumns(sheet, ctx.catalog)
}

export function missingRequiredIssues(
  fields: Record<string, string>,
  columns: ImportColumn[],
): ImportIssue[] {
  return columns
    .filter((column) => column.required && !(fields[column.field] ?? '').trim())
    .map((column) =>
      issue('missing_required', 'error', `Falta ${column.label}`),
    )
}

export function finalizeRow(input: {
  sheet: ImportSheet
  rowNumber: number
  summary: string
  issues: ImportIssue[]
  candidates?: ImportPersonCandidate[]
  details?: ImportRowDto['details']
  duplicates?: DuplicateTicket[]
  input?: TicketCreateInput | null
  needsResolution?: boolean
}): AnalyzedImportRow {
  const hasError = input.issues.some((item) => item.severity === 'error')
  const status = hasError
    ? 'error'
    : input.needsResolution
      ? 'needs_resolution'
      : input.issues.some((item) => item.severity === 'warning')
        ? 'warning'
        : 'ready'
  const details = input.details ?? { entries: [] }
  const duplicateTickets = (input.duplicates ?? []).map((item) => ({
    id: item.id,
    status: item.status,
    createdAt: item.createdAt,
  }))
  return {
    dto: {
      key: rowKey(input.sheet, input.rowNumber),
      sheet: input.sheet,
      rowNumber: input.rowNumber,
      status,
      summary: input.summary,
      issues: input.issues,
      candidates: input.candidates ?? [],
      details,
      duplicateTickets,
    },
    input:
      status === 'error' || status === 'needs_resolution'
        ? null
        : (input.input ?? null),
  }
}

export function personName(
  fields: Record<string, string>,
  lastNameField = 'lookupLastName',
  firstNameField = 'lookupFirstName',
): string {
  const lastName = (fields[lastNameField] ?? fields.lastName ?? '').trim()
  const firstName = (fields[firstNameField] ?? fields.firstName ?? '').trim()
  const name = [lastName, firstName].filter(Boolean).join(', ')
  return name || 'Fila sin nombre'
}

export async function addActiveDuplicates(
  ctx: AnalyzeContext,
  input: TicketCreateInput,
  issues: ImportIssue[],
): Promise<DuplicateTicket[]> {
  const duplicates = await findDuplicateTickets(
    ctx.db,
    input,
    input.requestData ?? {},
  )
  for (const duplicate of duplicates) {
    issues.push(
      issue(
        'duplicate_active_ticket',
        'warning',
        `Ya existe un tiquet activo para este destino (#${duplicate.id.slice(0, 8)})`,
      ),
    )
  }
  return duplicates
}

export async function addValidationIssues(
  ctx: AnalyzeContext,
  input: TicketCreateInput,
  issues: ImportIssue[],
): Promise<void> {
  try {
    await prepareTicketForCreate({
      tx: ctx.db,
      actor: ctx.actor,
      type: input.type,
      targetPersonId: input.targetPersonId,
      targetMediaId: input.targetMediaId,
      requestData: input.requestData,
    })
  } catch (error) {
    if (error instanceof AppError) {
      issues.push(issue(error.code, 'error', error.message))
      return
    }
    if (error instanceof ZodError) {
      const message = error.issues.map((item) => item.message).join(', ')
      issues.push(issue('validation_error', 'error', message))
      return
    }
    throw error
  }
}

export function hasErrors(issues: ImportIssue[]): boolean {
  return issues.some((item) => item.severity === 'error')
}

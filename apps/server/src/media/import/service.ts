import { sql } from 'drizzle-orm'

import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { AppError } from '../../http/errors.js'
import type { ImportIssue } from '../../tickets/import/dto.js'
import { normalizeLookup } from '../../tickets/import/resolve.js'
import { createMedia } from '../inventory.js'
import type { MediaTypeDto } from '../types.js'
import { listMediaTypes } from '../types.js'
import { parseMediaImportWorkbook } from './parser.js'

export type MediaImportRowDto = {
  key: string
  rowNumber: number
  status: 'ready' | 'error'
  mediaTypeId: string | null
  mediaTypeName: string
  identifier: string | null
  issues: ImportIssue[]
}

export type MediaImportPreviewDto = { rows: MediaImportRowDto[] }

export type MediaImportRowInput = {
  key: string
  rowNumber: number
  input: { mediaTypeId: string; identifier: string | null }
}

export type MediaImportCommitRowResult = {
  key: string
  rowNumber: number
  status: 'created' | 'failed'
  mediaId?: string
  message?: string
}

export type MediaImportCommitResult = {
  created: number
  failed: number
  rows: MediaImportCommitRowResult[]
}

type PreparedRow = {
  rowNumber: number
  mediaType: string
  identifier: string | null
  type: MediaTypeDto | null
  issues: ImportIssue[]
}

type Analysis = {
  rows: MediaImportRowDto[]
  inputs: Map<string, MediaImportRowInput>
}

function issue(code: string, message: string): ImportIssue {
  return { code, severity: 'error', message }
}

async function existingIdentifiers(
  db: Database,
  pairs: Array<{ mediaTypeId: string; identifierLower: string }>,
): Promise<Set<string>> {
  if (pairs.length === 0) return new Set()
  const records = pairs.map((pair) => ({
    media_type_id: pair.mediaTypeId,
    identifier_lower: pair.identifierLower,
  }))
  const result = await db.execute(sql`
    select distinct m.media_type_id, lower(m.identifier) as identifier_lower
    from public.access_media m
    join jsonb_to_recordset(${JSON.stringify(records)}::jsonb)
      as c(media_type_id uuid, identifier_lower text)
      on c.media_type_id = m.media_type_id
      and c.identifier_lower = lower(m.identifier)
    where m.identifier is not null
  `)
  return new Set(
    (
      result.rows as Array<{
        media_type_id: string
        identifier_lower: string
      }>
    ).map((row) => `${row.media_type_id}:${row.identifier_lower}`),
  )
}

function resolveTypes(types: MediaTypeDto[]) {
  const map = new Map<string, MediaTypeDto>()
  for (const type of types) map.set(normalizeLookup(type.name), type)
  return map
}

function prepareRows(
  parsed: Awaited<ReturnType<typeof parseMediaImportWorkbook>>,
  types: MediaTypeDto[],
): PreparedRow[] {
  const lookup = resolveTypes(types)
  return parsed.map((row) => {
    const type = lookup.get(normalizeLookup(row.mediaType)) ?? null
    const identifier = row.identifier.trim() || null
    const issues: ImportIssue[] = []
    if (!type) {
      issues.push(
        issue(
          'unknown_media_type',
          'No se encontró un tipo de medio activo con ese nombre',
        ),
      )
    } else if (type.requiresIdentifier && !identifier) {
      issues.push(
        issue('missing_identifier', 'El tipo de medio requiere folio'),
      )
    }
    return {
      rowNumber: row.rowNumber,
      mediaType: row.mediaType,
      identifier,
      type,
      issues,
    }
  })
}

function markFileDuplicates(rows: PreparedRow[]): void {
  const groups = new Map<string, PreparedRow[]>()
  for (const row of rows) {
    if (!row.type || !row.identifier) continue
    const key = `${row.type.id}:${row.identifier.toLowerCase()}`
    const list = groups.get(key) ?? []
    list.push(row)
    groups.set(key, list)
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue
    for (const row of group) {
      row.issues.push(
        issue('duplicate_in_file', 'El folio está duplicado en el archivo'),
      )
    }
  }
}

async function markExisting(db: Database, rows: PreparedRow[]): Promise<void> {
  const pairs = new Map<
    string,
    { mediaTypeId: string; identifierLower: string }
  >()
  for (const row of rows) {
    if (!row.type || !row.identifier) continue
    const key = `${row.type.id}:${row.identifier.toLowerCase()}`
    if (!pairs.has(key)) {
      pairs.set(key, {
        mediaTypeId: row.type.id,
        identifierLower: row.identifier.toLowerCase(),
      })
    }
  }
  const existing = await existingIdentifiers(db, [...pairs.values()])
  for (const row of rows) {
    if (!row.type || !row.identifier) continue
    const key = `${row.type.id}:${row.identifier.toLowerCase()}`
    if (existing.has(key)) {
      row.issues.push(
        issue(
          'identifier_taken',
          'Ya existe un medio con ese folio en este tipo',
        ),
      )
    }
  }
}

async function loadMediaImportAnalysis(input: {
  db: Database
  actor: Actor
  fileName: string
  fileBase64: string
}): Promise<Analysis> {
  const types = (await listMediaTypes(input.db, input.actor)).filter(
    (type) => type.isActive,
  )
  const parsed = await parseMediaImportWorkbook({
    fileName: input.fileName,
    fileBase64: input.fileBase64,
  })
  if (parsed.length === 0) {
    throw new AppError(
      422,
      'empty_import',
      'El archivo no contiene filas con datos',
    )
  }
  const prepared = prepareRows(parsed, types)
  markFileDuplicates(prepared)
  await markExisting(input.db, prepared)
  const rows: MediaImportRowDto[] = []
  const inputs = new Map<string, MediaImportRowInput>()
  for (const item of prepared) {
    const key = `medios:${item.rowNumber}`
    const status = item.issues.length > 0 ? 'error' : 'ready'
    const row: MediaImportRowDto = {
      key,
      rowNumber: item.rowNumber,
      status,
      mediaTypeId: item.type?.id ?? null,
      mediaTypeName: item.type?.name ?? item.mediaType.trim(),
      identifier: item.identifier,
      issues: item.issues,
    }
    rows.push(row)
    if (status === 'ready' && item.type) {
      inputs.set(key, {
        key,
        rowNumber: item.rowNumber,
        input: { mediaTypeId: item.type.id, identifier: item.identifier },
      })
    }
  }
  return { rows, inputs }
}

export async function previewMediaImport(input: {
  db: Database
  actor: Actor
  fileName: string
  fileBase64: string
}): Promise<MediaImportPreviewDto> {
  const analysis = await loadMediaImportAnalysis(input)
  return { rows: analysis.rows }
}

function rowNumberForKey(key: string): number {
  const value = Number(key.split(':')[1])
  return Number.isFinite(value) ? value : 0
}

function failedRow(
  key: string,
  rowNumber: number,
  message: string,
): MediaImportCommitRowResult {
  return { key, rowNumber, status: 'failed', message }
}

async function commitRow(input: {
  db: Database
  actor: Actor
  key: string
  row: MediaImportRowDto | undefined
  entry: MediaImportRowInput | undefined
}): Promise<MediaImportCommitRowResult> {
  const { db, actor, key, row, entry } = input
  if (!row) {
    return failedRow(
      key,
      rowNumberForKey(key),
      'Fila no encontrada en el archivo',
    )
  }
  if (row.status !== 'ready' || !entry) {
    return failedRow(
      key,
      row.rowNumber,
      row.issues[0]?.message ?? 'La fila tiene errores',
    )
  }
  try {
    const media = await createMedia(db, actor, entry.input)
    return {
      key,
      rowNumber: row.rowNumber,
      status: 'created',
      mediaId: media.id,
    }
  } catch (error) {
    if (error instanceof AppError) {
      return failedRow(key, row.rowNumber, error.message)
    }
    throw error
  }
}

export async function commitMediaImport(input: {
  db: Database
  actor: Actor
  fileName: string
  fileBase64: string
  selected: string[]
}): Promise<MediaImportCommitResult> {
  const analysis = await loadMediaImportAnalysis(input)
  const rowsByKey = new Map(analysis.rows.map((row) => [row.key, row]))
  const results: MediaImportCommitRowResult[] = []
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

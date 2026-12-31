import type { MediaDto } from '../../media/inventory.js'
import type { TicketCreateInput } from '../schemas.js'
import { resolvePersonRowForSheet } from './analyze-person-row.js'
import {
  addActiveDuplicates,
  addValidationIssues,
  finalizeRow,
  hasErrors,
  issue,
  type AnalyzeContext,
  type AnalyzedImportRow,
} from './analyze-shared.js'
import type { ImportIssue } from './dto.js'
import { lookupMedia, resolveMediaType } from './media-lookup.js'
import { mediaActionFrom } from './media-action.js'
import type { ParsedImportRow } from './parser.js'

type ReplacementMedias = { oldMedia: MediaDto; replacementMedia: MediaDto }

function replacementEntries(input: {
  medias: ReplacementMedias
  action: 'return' | 'retire'
}): Array<{ label: string; value: string }> {
  return [
    { label: 'Tipo de medio', value: input.medias.oldMedia.mediaTypeName },
    {
      label: 'Medio anterior',
      value: input.medias.oldMedia.identifier ?? 'Sin folio',
    },
    {
      label: 'Medio de reemplazo',
      value: input.medias.replacementMedia.identifier ?? 'Sin folio',
    },
    {
      label: 'Destino del medio anterior',
      value: input.action === 'return' ? 'Devolver' : 'Retirar',
    },
  ]
}

function replacementRow(
  row: ParsedImportRow,
  summary: string,
  issues: ImportIssue[],
  entries: Array<{ label: string; value: string }> = [],
): AnalyzedImportRow {
  return finalizeRow({
    sheet: 'replacement',
    rowNumber: row.rowNumber,
    summary,
    issues,
    details: { entries },
    input: null,
  })
}

async function resolveReplacementMedias(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
  issues: ImportIssue[],
): Promise<ReplacementMedias | null> {
  const mediaType = resolveMediaType(ctx, row.fields.mediaTypeId, issues)
  if (!mediaType) return null
  const oldMedia = await lookupMedia({
    ctx,
    mediaTypeId: mediaType.id,
    identifier: (row.fields.oldMediaIdentifier ?? '').trim(),
    label: 'anterior',
    issues,
  })
  const replacementMedia = await lookupMedia({
    ctx,
    mediaTypeId: mediaType.id,
    identifier: (row.fields.replacementMediaIdentifier ?? '').trim(),
    label: 'de reemplazo',
    issues,
  })
  if (!oldMedia || !replacementMedia) return null
  return { oldMedia, replacementMedia }
}

function replacementInput(input: {
  personId: string
  medias: ReplacementMedias
  action: 'return' | 'retire'
  row: ParsedImportRow
}): TicketCreateInput {
  const { personId, medias, action, row } = input
  return {
    type: 'replacement',
    targetPersonId: personId,
    requestData: {
      oldMediaId: medias.oldMedia.id,
      replacementMediaId: medias.replacementMedia.id,
      oldMediaAction: action,
    },
    description: (row.fields.description ?? '').trim() || null,
  }
}

export async function analyzeReplacement(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
): Promise<AnalyzedImportRow> {
  const issues: ImportIssue[] = []
  const resolved = await resolvePersonRowForSheet({
    ctx,
    row,
    sheet: 'replacement',
    issues,
  })
  if (resolved.kind !== 'person') return resolved.row
  const person = resolved.person
  const summary = `${person.lastName}, ${person.firstName}`
  const actionValue = mediaActionFrom(row.fields.oldMediaAction ?? '')
  if (actionValue.error) {
    issues.push(issue('invalid_media_action', 'error', actionValue.error))
  }
  if (!actionValue.action) return replacementRow(row, summary, issues)
  const medias = await resolveReplacementMedias(ctx, row, issues)
  if (!medias || hasErrors(issues)) return replacementRow(row, summary, issues)
  const input = replacementInput({
    personId: person.id,
    medias,
    action: actionValue.action,
    row,
  })
  const entries = replacementEntries({ medias, action: actionValue.action })
  await addValidationIssues(ctx, input, issues)
  if (hasErrors(issues)) {
    return replacementRow(row, summary, issues, entries)
  }
  const duplicates = await addActiveDuplicates(ctx, input, issues)
  return finalizeRow({
    sheet: 'replacement',
    rowNumber: row.rowNumber,
    summary,
    issues,
    details: { entries },
    duplicates,
    input,
  })
}

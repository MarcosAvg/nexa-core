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
import { lookupMedia, mediaEntries, resolveMediaType } from './media-lookup.js'
import type { ParsedImportRow } from './parser.js'
import {
  replacementReasonFrom,
  replacementReasonLabel,
  type ReplacementReason,
} from './replacement-reason.js'

function replacementEntries(
  media: MediaDto,
  reason: ReplacementReason,
): Array<{ label: string; value: string }> {
  return mediaEntries(media, [
    { label: 'Motivo', value: replacementReasonLabel(reason) },
  ])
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

async function resolveOldMedia(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
  issues: ImportIssue[],
): Promise<MediaDto | null> {
  const mediaType = resolveMediaType(ctx, row.fields.mediaTypeId, issues)
  if (!mediaType) return null
  return lookupMedia({
    ctx,
    mediaTypeId: mediaType.id,
    identifier: (row.fields.oldMediaIdentifier ?? '').trim(),
    label: 'anterior',
    issues,
  })
}

function replacementInput(input: {
  personId: string
  oldMedia: MediaDto
  reason: ReplacementReason
  row: ParsedImportRow
}): TicketCreateInput {
  const { personId, oldMedia, reason, row } = input
  return {
    type: 'replacement',
    targetPersonId: personId,
    requestData: { oldMediaId: oldMedia.id, reason },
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
  const reasonValue = replacementReasonFrom(row.fields.reason ?? '')
  if (reasonValue.error) {
    issues.push(issue('invalid_replacement_reason', 'error', reasonValue.error))
  }
  if (!reasonValue.reason) return replacementRow(row, summary, issues)
  const oldMedia = await resolveOldMedia(ctx, row, issues)
  if (!oldMedia || hasErrors(issues))
    return replacementRow(row, summary, issues)
  const input = replacementInput({
    personId: person.id,
    oldMedia,
    reason: reasonValue.reason,
    row,
  })
  const entries = replacementEntries(oldMedia, reasonValue.reason)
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

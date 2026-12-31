import type { MediaDto } from '../../media/inventory.js'
import type { TicketCreateInput } from '../schemas.js'
import {
  addActiveDuplicates,
  addValidationIssues,
  columnsFor,
  finalizeRow,
  hasErrors,
  issue,
  missingRequiredIssues,
  type AnalyzeContext,
  type AnalyzedImportRow,
} from './analyze-shared.js'
import type { ImportIssue } from './dto.js'
import { lookupMedia, mediaEntries, resolveMediaType } from './media-lookup.js'
import type { ParsedImportRow } from './parser.js'

function failureDescription(fields: Record<string, string>): string {
  const parts = [
    { label: 'Descripción', value: (fields.failureDescription ?? '').trim() },
    { label: 'Ubicación', value: (fields.failureLocation ?? '').trim() },
    { label: 'Desde cuándo', value: (fields.failureSince ?? '').trim() },
    { label: 'Urgencia', value: (fields.failureUrgency ?? '').trim() },
  ]
  return parts
    .filter((item) => item.value)
    .map((item) => `${item.label}: ${item.value}`)
    .join('\n')
}

function failureEntries(
  fields: Record<string, string>,
  media: MediaDto,
): Array<{ label: string; value: string }> {
  const extra = [
    { label: 'Descripción', value: (fields.failureDescription ?? '').trim() },
    { label: 'Ubicación', value: (fields.failureLocation ?? '').trim() },
    { label: 'Desde cuándo', value: (fields.failureSince ?? '').trim() },
    { label: 'Urgencia', value: (fields.failureUrgency ?? '').trim() },
  ].filter((item) => item.value)
  return mediaEntries(media, extra)
}

function failureRow(
  row: ParsedImportRow,
  summary: string,
  issues: ImportIssue[],
  entries: Array<{ label: string; value: string }> = [],
): AnalyzedImportRow {
  return finalizeRow({
    sheet: 'failure_report',
    rowNumber: row.rowNumber,
    summary,
    issues,
    details: { entries },
    input: null,
  })
}

function failureSummary(row: ParsedImportRow): string {
  return `${(row.fields.mediaIdentifier ?? '').trim()} · ${(row.fields.mediaTypeId ?? '').trim()}`
}

async function resolveFailureMedia(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
): Promise<
  { media: MediaDto; issues: ImportIssue[] } | { error: AnalyzedImportRow }
> {
  const issues = missingRequiredIssues(
    row.fields,
    columnsFor(ctx, 'failure_report'),
  )
  const baseSummary = failureSummary(row)
  if (hasErrors(issues)) {
    return { error: failureRow(row, baseSummary, issues) }
  }
  const mediaType = resolveMediaType(ctx, row.fields.mediaTypeId, issues)
  if (!mediaType) return { error: failureRow(row, baseSummary, issues) }
  const identifier = (row.fields.mediaIdentifier ?? '').trim()
  const media = await lookupMedia({
    ctx,
    mediaTypeId: mediaType.id,
    identifier,
    label: 'con folio',
    issues,
  })
  if (!media) return { error: failureRow(row, baseSummary, issues) }
  return { media, issues }
}

export async function analyzeFailureReport(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
): Promise<AnalyzedImportRow> {
  const resolved = await resolveFailureMedia(ctx, row)
  if ('error' in resolved) return resolved.error
  const { media, issues } = resolved
  if (media.status === 'retired') {
    issues.push(
      issue(
        'inactive_media',
        'warning',
        'El medio está dado de baja definitiva',
      ),
    )
  }
  const summary = `${media.identifier ?? 'Sin folio'} · ${media.mediaTypeName}`
  const input: TicketCreateInput = {
    type: 'failure_report',
    targetMediaId: media.id,
    requestData: {},
    description: failureDescription(row.fields) || null,
  }
  await addValidationIssues(ctx, input, issues)
  if (hasErrors(issues)) {
    return failureRow(row, summary, issues, failureEntries(row.fields, media))
  }
  const duplicates = await addActiveDuplicates(ctx, input, issues)
  return finalizeRow({
    sheet: 'failure_report',
    rowNumber: row.rowNumber,
    summary,
    issues,
    details: { entries: failureEntries(row.fields, media) },
    duplicates,
    input,
  })
}

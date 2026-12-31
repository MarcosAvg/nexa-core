import { findMediaByIdentifier } from '../../media/list.js'
import type { MediaDto } from '../../media/inventory.js'
import type { MediaTypeDto } from '../../media/types.js'
import type { AnalyzeContext } from './analyze-shared.js'
import { issue } from './analyze-shared.js'
import type { ImportIssue } from './dto.js'
import { resolveByName } from './resolve.js'

export function resolveMediaType(
  ctx: AnalyzeContext,
  raw: string | undefined,
  issues: ImportIssue[],
): MediaTypeDto | null {
  const result = resolveByName(
    ctx.catalog.mediaTypes,
    raw ?? '',
    'Tipo de medio',
  )
  if (result.error) {
    issues.push(issue('unknown_catalog_value', 'error', result.error))
  }
  return result.item
}

export async function lookupMedia(input: {
  ctx: AnalyzeContext
  mediaTypeId: string
  identifier: string
  label: string
  issues: ImportIssue[]
}): Promise<MediaDto | null> {
  const { ctx, mediaTypeId, identifier, label, issues } = input
  const media = await findMediaByIdentifier(ctx.db, ctx.actor, {
    identifier,
    mediaTypeId,
  })
  if (!media) {
    issues.push(
      issue(
        'media_not_found',
        'error',
        `No se encontró el medio ${label} "${identifier}"`,
      ),
    )
  }
  return media
}

export function mediaEntries(
  media: MediaDto,
  extra: Array<{ label: string; value: string }> = [],
): Array<{ label: string; value: string }> {
  return [
    { label: 'Folio', value: media.identifier ?? 'Sin folio' },
    { label: 'Tipo de medio', value: media.mediaTypeName },
    { label: 'Estado', value: media.status },
    ...extra,
  ]
}

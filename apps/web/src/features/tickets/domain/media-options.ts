import type { AvailableMediaOption } from '@/features/media'
import type { TicketAssignableMedia } from '../schemas'

export function toAvailableOption(
  media: TicketAssignableMedia,
): AvailableMediaOption {
  return {
    id: media.id,
    identifier: media.identifier,
    label: `${media.identifier ?? 'Sin folio'} · ${media.mediaTypeName}`,
    mediaTypeId: media.mediaTypeId,
    mediaTypeName: media.mediaTypeName,
    mediaTypeColor: media.mediaTypeColor,
    typeBuildingIds: media.typeBuildingIds,
    requiresProgramming: media.requiresProgramming,
    requiresResponsiva: media.requiresResponsiva,
  }
}

export function filterTicketMedia(
  media: TicketAssignableMedia[],
  search: string,
): AvailableMediaOption[] {
  const needle = search.trim().toLocaleLowerCase('es-MX')
  return media
    .filter(
      (item) =>
        !needle ||
        (item.identifier ?? '').toLocaleLowerCase('es-MX').includes(needle),
    )
    .map(toAvailableOption)
}

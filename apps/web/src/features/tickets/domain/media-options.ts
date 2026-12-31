import type { AvailableMediaOption } from '@/features/media'
import type { PersonAccessPayload } from '@/features/personnel'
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

export function requiredMediaTypesForAccess<T extends { id: string }>(
  access: PersonAccessPayload,
  mediaTypes: T[],
): T[] {
  const required = new Set(
    access.floorAccess
      .filter((group) => group.floorIds.length > 0)
      .map((group) => group.mediaTypeId),
  )
  return mediaTypes.filter((type) => required.has(type.id))
}

export function missingRequiredMediaTypesForAccess<T extends { id: string }>(
  access: PersonAccessPayload,
  mediaTypes: T[],
  activeTypeIds: Iterable<string>,
): T[] {
  const active = new Set(activeTypeIds)
  return requiredMediaTypesForAccess(access, mediaTypes).filter(
    (type) => !active.has(type.id),
  )
}

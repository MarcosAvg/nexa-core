import type { Media } from '../schemas'

export function isExactAvailable(
  media: Media | null,
  typeId: string,
): media is Media {
  return Boolean(
    media &&
    media.status === 'available' &&
    (!typeId || media.mediaTypeId === typeId),
  )
}

export function canCreateMedia(input: {
  typeId: string
  identifier: string
  checking: boolean
  exact: Media | null
}): boolean {
  return Boolean(
    input.typeId && input.identifier && !input.checking && input.exact === null,
  )
}

export function assignActionLabel(
  hasSelection: boolean,
  canCreate: boolean,
  confirmCreate: boolean,
) {
  if (hasSelection || !canCreate) return 'Asignar'
  return confirmCreate ? 'Sí, crear y asignar' : 'Crear y asignar'
}

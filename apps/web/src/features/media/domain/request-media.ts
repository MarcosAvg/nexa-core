import type { Personnel } from '@/features/personnel'
import type { MediaType } from '../schemas'

export function mediaTypesWithAccess(
  person: Pick<Personnel, 'floorAccess'>,
  types: MediaType[],
): MediaType[] {
  const allowed = new Set(person.floorAccess.map((item) => item.mediaTypeId))
  return types.filter((type) => allowed.has(type.id))
}

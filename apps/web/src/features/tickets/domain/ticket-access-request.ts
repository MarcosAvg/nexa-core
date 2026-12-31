import {
  personAccessPayloadSchema,
  type PersonAccessOptions,
  type PersonAccessPayload,
} from '@/features/personnel'

export function requestedTicketAccess(
  requestData: Record<string, unknown>,
): PersonAccessPayload | null {
  const parsed = personAccessPayloadSchema.safeParse(requestData.access)
  return parsed.success ? parsed.data : null
}

type RequestedAccessFloor = { id: string; name: string }
type RequestedAccessSpecial = { id: string; name: string }
type RequestedAccessMedia = {
  mediaTypeId: string
  mediaTypeName: string
  color: string | null
  floors: RequestedAccessFloor[]
  specials: RequestedAccessSpecial[]
}
export type RequestedAccessGroup = {
  buildingId: string | null
  buildingName: string
  media: RequestedAccessMedia[]
}

type DraftGroup = {
  buildingId: string | null
  buildingName: string
  media: Map<string, RequestedAccessMedia>
}

type Drafts = Map<string, DraftGroup>

function indexAccess(options: PersonAccessOptions) {
  const floors = new Map<
    string,
    { buildingId: string; buildingName: string; floorName: string }
  >()
  const specials = new Map<
    string,
    { buildingId: string; buildingName: string; specialName: string }
  >()
  for (const building of options.buildings) {
    for (const floor of building.floors) {
      floors.set(floor.id, {
        buildingId: building.id,
        buildingName: building.name,
        floorName: floor.name,
      })
    }
    for (const special of building.specialAccesses) {
      specials.set(special.id, {
        buildingId: building.id,
        buildingName: building.name,
        specialName: special.name,
      })
    }
  }
  return { floors, specials }
}

function draftFor(drafts: Drafts, id: string | null, name: string) {
  const key = id ?? '__unknown__'
  const current = drafts.get(key)
  if (current) return current
  const draft: DraftGroup = {
    buildingId: id,
    buildingName: name,
    media: new Map(),
  }
  drafts.set(key, draft)
  return draft
}

function ensureMediaDraft(
  draft: DraftGroup,
  type: PersonAccessOptions['mediaTypes'][number] | undefined,
  mediaTypeId: string,
) {
  const existing = draft.media.get(mediaTypeId)
  if (existing) return existing
  const created: RequestedAccessMedia = {
    mediaTypeId,
    mediaTypeName: type?.name ?? 'Tipo no disponible',
    color: type?.color ?? null,
    floors: [],
    specials: [],
  }
  draft.media.set(mediaTypeId, created)
  return created
}

function addFloorMedia(input: {
  drafts: Drafts
  type: PersonAccessOptions['mediaTypes'][number] | undefined
  index: ReturnType<typeof indexAccess>['floors']
  mediaTypeId: string
  floorId: string
}) {
  const { drafts, type, index, mediaTypeId, floorId } = input
  const hit = index.get(floorId)
  const draft = draftFor(
    drafts,
    hit?.buildingId ?? null,
    hit?.buildingName ?? 'Edificio no disponible',
  )
  const media = ensureMediaDraft(draft, type, mediaTypeId)
  if (media.floors.some((floor) => floor.id === floorId)) return
  media.floors.push({
    id: floorId,
    name: hit?.floorName ?? 'Piso no disponible',
  })
}

function addFloors(
  drafts: Drafts,
  options: PersonAccessOptions,
  floorsIndex: ReturnType<typeof indexAccess>['floors'],
  group: { mediaTypeId: string; floorIds: string[] },
) {
  const type = options.mediaTypes.find((item) => item.id === group.mediaTypeId)
  for (const floorId of group.floorIds) {
    addFloorMedia({
      drafts,
      type,
      index: floorsIndex,
      mediaTypeId: group.mediaTypeId,
      floorId,
    })
  }
}

function addSpecials(
  drafts: Drafts,
  options: PersonAccessOptions,
  specialsIndex: ReturnType<typeof indexAccess>['specials'],
  group: { mediaTypeId: string; specialAccessIds: string[] },
) {
  const type = options.mediaTypes.find((item) => item.id === group.mediaTypeId)
  for (const specialId of group.specialAccessIds) {
    const hit = specialsIndex.get(specialId)
    const draft = draftFor(
      drafts,
      hit?.buildingId ?? null,
      hit?.buildingName ?? 'Edificio no disponible',
    )
    const media = ensureMediaDraft(draft, type, group.mediaTypeId)
    if (media.specials.some((special) => special.id === specialId)) continue
    media.specials.push({
      id: specialId,
      name: hit?.specialName ?? 'Acceso no disponible',
    })
  }
}

function orderedGroups(
  drafts: Drafts,
  options: PersonAccessOptions,
): RequestedAccessGroup[] {
  const mediaOrder = new Map(options.mediaTypes.map((type, i) => [type.id, i]))
  const ids = options.buildings
    .map((building) => building.id)
    .filter((id) => drafts.has(id))
  if (drafts.has('__unknown__')) ids.push('__unknown__')
  return ids.flatMap((id) => {
    const draft = drafts.get(id)
    if (!draft) return []
    return [
      {
        buildingId: draft.buildingId,
        buildingName: draft.buildingName,
        media: [...draft.media.values()].sort(
          (a, b) =>
            (mediaOrder.get(a.mediaTypeId) ?? Number.MAX_SAFE_INTEGER) -
            (mediaOrder.get(b.mediaTypeId) ?? Number.MAX_SAFE_INTEGER),
        ),
      },
    ]
  })
}

export function buildRequestedAccessGroups(
  access: PersonAccessPayload,
  options: PersonAccessOptions,
): RequestedAccessGroup[] {
  const index = indexAccess(options)
  const drafts: Drafts = new Map()
  for (const group of access.floorAccess) {
    addFloors(drafts, options, index.floors, group)
  }
  for (const group of access.specialAccess) {
    addSpecials(drafts, options, index.specials, group)
  }
  return orderedGroups(drafts, options)
}

import type { Actor } from '../auth/authorization.js'
import { loadScope } from '../authorization/scope.js'
import { AppError } from '../http/errors.js'
import type { Database } from '../db/client.js'
import { loadMediaRow, requireMediaType } from '../media/inventory.js'
import { listAvailableMediaByType, listMedia } from '../media/list.js'
import { listPersonMedia } from '../media/person-media.js'
import { listMediaTypes } from '../media/types.js'
import { getPersonnel, listPersonnel } from '../personnel/service.js'
import { listLocationNodes } from '../structure/buildings.js'
import { listOrgUnits } from '../structure/organization.js'
import { listSchedules } from '../structure/schedules.js'
import { loadTicketRow, requireTicketAccess } from './repository.js'
import { assertCanAttendTicket } from './shared.js'

export type TicketOptionsDto = {
  people: Array<{
    id: string
    fullName: string
    administrativeStatus: string
  }>
  media: Array<{
    id: string
    identifier: string | null
    mediaTypeId: string
    mediaTypeName: string
    mediaTypeColor: string
    status: string
  }>
  locationNodes: Awaited<ReturnType<typeof listLocationNodes>>
  organizationalUnits: Awaited<ReturnType<typeof listOrgUnits>>
  schedules: Awaited<ReturnType<typeof listSchedules>>
  mediaTypes: Awaited<ReturnType<typeof listMediaTypes>>
}

export async function getTicketOptions(
  db: Database,
  actor: Actor,
): Promise<TicketOptionsDto> {
  const [
    peoplePage,
    mediaPage,
    locationNodes,
    organizationalUnits,
    schedules,
    mediaTypes,
  ] = await Promise.all([
    listPersonnel(db, actor, { page: 1, pageSize: 100 }),
    listMedia(db, actor, { page: 1, pageSize: 100 }),
    listLocationNodes(db, actor),
    listOrgUnits(db, actor),
    listSchedules(db),
    listMediaTypes(db, actor),
  ])
  return {
    people: peoplePage.items.map((person) => ({
      id: person.id,
      fullName: `${person.firstName} ${person.lastName}`,
      administrativeStatus: person.administrativeStatus,
    })),
    media: mediaPage.items.map((media) => ({
      id: media.id,
      identifier: media.identifier,
      mediaTypeId: media.mediaTypeId,
      mediaTypeName: media.mediaTypeName,
      mediaTypeColor: media.mediaTypeColor,
      status: media.status,
    })),
    locationNodes,
    organizationalUnits,
    schedules,
    mediaTypes,
  }
}

type TicketMediaOptionDto = TicketOptionsDto['media'][number] & {
  typeBuildingIds: string[]
  requiresProgramming: boolean
  requiresResponsiva: boolean
}

export async function getTicketMediaOptions(
  db: Database,
  actor: Actor,
  ticketId: string,
  mediaTypeId: string,
): Promise<{ items: TicketMediaOptionDto[] }> {
  const ticket = await loadTicketRow(db, ticketId)
  await requireTicketAccess(db, actor, ticket, true)
  assertCanAttendTicket(actor, ticket.type)
  if (
    ticket.type === 'creation' &&
    !actor.capabilities.includes('media.manage')
  ) {
    throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
  }
  const scope = await loadScope(db, actor)
  await requireMediaType(db, scope, mediaTypeId)
  const items = await listAvailableMediaByType(db, actor, mediaTypeId)
  return {
    items: items.map((media) => ({
      id: media.id,
      identifier: media.identifier,
      mediaTypeId: media.mediaTypeId,
      mediaTypeName: media.mediaTypeName,
      mediaTypeColor: media.mediaTypeColor,
      status: media.status,
      typeBuildingIds: media.typeBuildingIds,
      requiresProgramming: media.requiresProgramming,
      requiresResponsiva: media.requiresResponsiva,
    })),
  }
}

export type TicketResolveContextDto = {
  person: Awaited<ReturnType<typeof getPersonnel>> | null
  media: Awaited<ReturnType<typeof listPersonMedia>>
  targetMedia: {
    id: string
    identifier: string | null
    mediaTypeId: string
    mediaTypeName: string
    mediaTypeColor: string
    status: string
  } | null
}

export async function getTicketResolveContext(
  db: Database,
  actor: Actor,
  ticketId: string,
): Promise<TicketResolveContextDto> {
  const ticket = await loadTicketRow(db, ticketId)
  await requireTicketAccess(db, actor, ticket, true)
  assertCanAttendTicket(actor, ticket.type)
  if (
    ['modification', 'block', 'termination', 'assignment'].includes(
      ticket.type,
    ) &&
    ticket.target_person_id
  ) {
    return {
      person: await getPersonnel(db, actor, ticket.target_person_id),
      media: [],
      targetMedia: null,
    }
  }
  if (ticket.type === 'replacement' && ticket.target_person_id) {
    return {
      person: null,
      media: await listPersonMedia(db, actor, ticket.target_person_id),
      targetMedia: null,
    }
  }
  if (
    ['replacement', 'failure_report'].includes(ticket.type) &&
    ticket.target_media_id
  ) {
    const media = await loadMediaRow(db, ticket.target_media_id)
    return {
      person: null,
      media: [],
      targetMedia: {
        id: media.id,
        identifier: media.identifier,
        mediaTypeId: media.media_type_id,
        mediaTypeName: media.media_type_name,
        mediaTypeColor: media.media_type_color,
        status: media.status,
      },
    }
  }
  return { person: null, media: [], targetMedia: null }
}

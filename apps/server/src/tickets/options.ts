import type { Actor } from '../auth/authorization.js'
import type { Database } from '../db/client.js'
import { listMedia } from '../media/list.js'
import { getPersonnel, listPersonnel } from '../personnel/service.js'
import { listLocationNodes } from '../structure/buildings.js'
import { listOrgUnits } from '../structure/organization.js'
import { loadTicketRow, requireTicketAccess } from './repository.js'

export type TicketOptionsDto = {
  people: Array<{
    id: string
    fullName: string
    administrativeStatus: string
  }>
  media: Array<{
    id: string
    identifier: string | null
    mediaTypeName: string
    mediaTypeColor: string
    status: string
  }>
  locationNodes: Awaited<ReturnType<typeof listLocationNodes>>
  organizationalUnits: Awaited<ReturnType<typeof listOrgUnits>>
}

export async function getTicketOptions(
  db: Database,
  actor: Actor,
): Promise<TicketOptionsDto> {
  const [peoplePage, mediaPage, locationNodes, organizationalUnits] =
    await Promise.all([
      listPersonnel(db, actor, { page: 1, pageSize: 100 }),
      listMedia(db, actor, { page: 1, pageSize: 100 }),
      listLocationNodes(db, actor),
      listOrgUnits(db, actor),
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
      mediaTypeName: media.mediaTypeName,
      mediaTypeColor: media.mediaTypeColor,
      status: media.status,
    })),
    locationNodes,
    organizationalUnits,
  }
}

export async function getTicketResolveContext(
  db: Database,
  actor: Actor,
  ticketId: string,
): Promise<{ person: Awaited<ReturnType<typeof getPersonnel>> | null }> {
  const ticket = await loadTicketRow(db, ticketId)
  await requireTicketAccess(db, actor, ticket, true)
  if (ticket.type !== 'modification' || !ticket.target_person_id) {
    return { person: null }
  }
  return { person: await getPersonnel(db, actor, ticket.target_person_id) }
}

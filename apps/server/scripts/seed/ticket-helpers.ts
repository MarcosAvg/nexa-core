import type { SeedClient } from './api-client.js'
import type { SeedInventory } from './inventory.js'
import { floorIdsFor, type PermissionKey } from './media-fixtures.js'
import { NEW_PERSON_REQUEST } from './people-fixtures.js'
import type { SeedPeople, SeedPerson } from './people.js'
import type { SeedStructure } from './structure.js'

export type SeedTicketInput = {
  admin: SeedClient
  operator: SeedClient
  requester: SeedClient
  structure: SeedStructure
  people: SeedPeople
  inventory: SeedInventory
}

export function requirePerson(people: SeedPeople, key: string): SeedPerson {
  const person = people[key]
  if (!person) throw new Error(`Persona desconocida: ${key}`)
  return person
}

export function requireMedia(inventory: SeedInventory, key: string): string {
  const mediaId = inventory.media[key]
  if (!mediaId) throw new Error(`Medio desconocido: ${key}`)
  return mediaId
}

export function accessPayload(
  structure: SeedStructure,
  mediaType: 'rfid' | 'credential' | 'qr',
  permissions: PermissionKey[],
) {
  return {
    floorAccess: [
      {
        mediaTypeId: structure.mediaTypes[mediaType],
        floorIds: floorIdsFor(structure, permissions),
      },
    ],
    specialAccess: permissions.includes('parking')
      ? [
          {
            mediaTypeId: structure.mediaTypes[mediaType],
            specialAccessIds: [structure.parking],
          },
        ]
      : [],
  }
}

export function creationRequest(
  structure: SeedStructure,
  input: {
    firstName: string
    lastName: string
    employeeNumber: string
    email: string
    access: Record<string, unknown>
  },
) {
  const schedule = structure.schedules.find(
    (item) => item.days.join(',') === '1,2,3,4,5',
  )
  if (!schedule)
    throw new Error('No hay horario de lunes a viernes en la semilla')
  return {
    ...NEW_PERSON_REQUEST,
    ...input,
    organizationalUnitId: structure.orgUnits.operations,
    buildingId: structure.buildings.central,
    baseFloorId: structure.floors.central1,
    scheduleId: schedule.id,
  }
}

export async function requestTicket(
  client: SeedClient,
  request: Promise<{ result: string; ticket?: { id: string } }>,
): Promise<string> {
  const response = await request
  if (response.result !== 'ticket' || !response.ticket) {
    throw new Error('La acción se ejecutó directo en lugar de crear un tiquet')
  }
  return response.ticket.id
}

export function start(client: SeedClient, ticketId: string) {
  return client.post(`/api/tickets/${ticketId}/start`)
}

export function comment(client: SeedClient, ticketId: string, body: string) {
  return client.post(`/api/tickets/${ticketId}/comments`, { body })
}

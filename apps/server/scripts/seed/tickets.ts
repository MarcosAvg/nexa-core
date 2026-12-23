import type { SeedClient } from './api-client.js'
import type { SeedInventory } from './inventory.js'
import { NEW_PERSON_REQUEST } from './people-fixtures.js'
import type { SeedPeople, SeedPerson } from './people.js'
import type { SeedStructure } from './structure.js'

type SeedTicketInput = {
  admin: SeedClient
  operator: SeedClient
  requester: SeedClient
  structure: SeedStructure
  people: SeedPeople
  inventory: SeedInventory
}

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

function requirePerson(people: SeedPeople, key: string): SeedPerson {
  const person = people[key]
  if (!person) throw new Error(`Persona desconocida: ${key}`)
  return person
}

function requireMedia(inventory: SeedInventory, key: string): string {
  const mediaId = inventory.media[key]
  if (!mediaId) throw new Error(`Medio desconocido: ${key}`)
  return mediaId
}

function creationRequest(
  structure: SeedStructure,
  firstName: string,
  lastName: string,
  employeeNumber: string,
) {
  const schedule = structure.schedules.find(
    (item) => item.days.join(',') === '1,2,3,4,5',
  )
  if (!schedule)
    throw new Error('No hay horario de lunes a viernes en la semilla')
  return {
    ...NEW_PERSON_REQUEST,
    firstName,
    lastName,
    employeeNumber,
    organizationalUnitId: structure.orgUnits.operations,
    buildingId: structure.buildings.central,
    baseFloorId: structure.floors.central1,
    scheduleId: schedule.id,
  }
}

async function requestTicket(
  client: SeedClient,
  request: Promise<{ result: string; ticket?: { id: string } }>,
): Promise<string> {
  const response = await request
  if (response.result !== 'ticket' || !response.ticket) {
    throw new Error('La acción se ejecutó directo en lugar de crear un tiquet')
  }
  return response.ticket.id
}

function start(client: SeedClient, ticketId: string) {
  return client.post(`/api/tickets/${ticketId}/start`)
}

function comment(client: SeedClient, ticketId: string, body: string) {
  return client.post(`/api/tickets/${ticketId}/comments`, { body })
}

function attachPng(client: SeedClient, ticketId: string, fileName: string) {
  return client.post(`/api/tickets/${ticketId}/attachments`, {
    fileName,
    mimeType: 'image/png',
    contentBase64: TINY_PNG_BASE64,
  })
}

async function createOpenRequests(input: SeedTicketInput): Promise<void> {
  const { requester, structure, people, inventory } = input
  const lucia = requirePerson(people, 'lucia')
  const jorge = requirePerson(people, 'jorge')
  const fernando = requirePerson(people, 'fernando')
  const maria = requirePerson(people, 'maria')

  await requestTicket(
    requester,
    requester.post(
      '/api/personnel',
      creationRequest(structure, 'Paola', 'Méndez', 'EMP-020'),
    ),
  )
  await requestTicket(
    requester,
    requester.patch(`/api/personnel/${lucia.id}`, {
      position: 'Supervisora de rondas',
    }),
  )
  await requestTicket(
    requester,
    requester.post(`/api/personnel/${jorge.id}/block`),
  )
  await requestTicket(
    requester,
    requester.post(`/api/personnel/${fernando.id}/terminate`, {
      mediaAction: 'return',
    }),
  )
  await requestTicket(
    requester,
    requester.post(`/api/personnel/${maria.id}/replace-media`, {
      oldMediaId: requireMedia(inventory, 'mariaRfid'),
      replacementMediaId: requireMedia(inventory, 'availableRfid'),
      oldMediaAction: 'retire',
    }),
  )
}

async function createCancelledTicket(input: SeedTicketInput): Promise<void> {
  const { requester, people } = input
  const carlos = requirePerson(people, 'carlos')
  const ticketId = await requestTicket(
    requester,
    requester.patch(`/api/personnel/${carlos.id}`, {
      position: 'Operador de tiquets',
    }),
  )
  await comment(
    requester,
    ticketId,
    'Se canceló porque el cambio ya no aplica.',
  )
  await requester.post(`/api/tickets/${ticketId}/cancel`)
}

async function createResolvedCreation(input: SeedTicketInput): Promise<void> {
  const { admin, structure } = input
  const ticketId = await requestTicket(
    input.requester,
    input.requester.post(
      '/api/personnel',
      creationRequest(
        structure,
        NEW_PERSON_REQUEST.firstName,
        NEW_PERSON_REQUEST.lastName,
        NEW_PERSON_REQUEST.employeeNumber,
      ),
    ),
  )
  await comment(admin, ticketId, 'Alta validada con Recursos Humanos.')
  await attachPng(admin, ticketId, 'solicitud-alta.png')
  await start(admin, ticketId)
  await admin.post(`/api/tickets/${ticketId}/resolve`, { outcome: 'created' })
}

async function createResolvedModification(
  input: SeedTicketInput,
): Promise<void> {
  const { operator, people } = input
  const gabriela = requirePerson(people, 'gabriela')
  const ticketId = await requestTicket(
    input.requester,
    input.requester.patch(`/api/personnel/${gabriela.id}`, {
      position: 'Analista senior de monitoreo',
      areaTeam: 'Monitoreo',
    }),
  )
  await start(operator, ticketId)
  await operator.post(`/api/tickets/${ticketId}/resolve`, {
    outcome: 'updated',
    changes: {
      position: 'Analista senior de monitoreo',
      areaTeam: 'Monitoreo',
    },
  })
}

async function createRepairedTicket(input: SeedTicketInput): Promise<void> {
  const { admin, inventory } = input
  const ticketId = await requestTicket(
    input.requester,
    input.requester.post(
      `/api/access-media/${requireMedia(inventory, 'anaRfid')}/failure-report`,
      {
        description: 'Tarjeta con lectura intermitente en el acceso principal',
      },
    ),
  )
  await start(admin, ticketId)
  await admin.post(`/api/tickets/${ticketId}/resolve`, { outcome: 'repaired' })
  await comment(
    admin,
    ticketId,
    'Se reprogramó la tarjeta y se validó el acceso.',
  )
}

async function createReplacementTicket(input: SeedTicketInput): Promise<void> {
  const { admin, inventory } = input
  const oldMediaId = requireMedia(inventory, 'diegoOldCredential')
  const replacementMediaId = requireMedia(inventory, 'availableCredential')
  const ticketId = await requestTicket(
    input.requester,
    input.requester.post(`/api/access-media/${oldMediaId}/failure-report`, {
      description: 'Credencial extraviada; se solicita reposición',
    }),
  )
  await start(admin, ticketId)
  await admin.post(`/api/tickets/${ticketId}/resolve`, {
    outcome: 'replaced',
    replacementMediaId,
  })
}

async function createRejectedTicket(input: SeedTicketInput): Promise<void> {
  const { admin, people } = input
  const maria = requirePerson(people, 'maria')
  const ticketId = await requestTicket(
    input.requester,
    input.requester.patch(`/api/personnel/${maria.id}`, {
      areaTeam: 'Nómina',
    }),
  )
  await start(admin, ticketId)
  await admin.post(`/api/tickets/${ticketId}/reject`, {
    reason: 'La información no coincide con Recursos Humanos',
  })
}

async function createPausedTicket(input: SeedTicketInput): Promise<void> {
  const { admin, inventory } = input
  const ticketId = await requestTicket(
    input.requester,
    input.requester.post(
      `/api/access-media/${requireMedia(inventory, 'luisCredential')}/failure-report`,
      {
        description: 'Credencial deteriorada en el lector del estacionamiento',
      },
    ),
  )
  await start(admin, ticketId)
  await admin.post(`/api/tickets/${ticketId}/pause`, {
    reason: 'Esperando respuesta del proveedor',
  })
}

async function createInProgressTicket(input: SeedTicketInput): Promise<void> {
  const { admin, inventory } = input
  const ticketId = await requestTicket(
    input.requester,
    input.requester.post(
      `/api/access-media/${requireMedia(inventory, 'carlosQr')}/failure-report`,
      { description: 'El código QR no abre el acceso del Piso 1' },
    ),
  )
  await start(admin, ticketId)
  await comment(
    admin,
    ticketId,
    'Se revisó el lector; pendiente prueba de acceso.',
  )
  await attachPng(admin, ticketId, 'evidencia-lector.png')
}

export async function createSeedTickets(input: SeedTicketInput): Promise<void> {
  await createOpenRequests(input)
  await createCancelledTicket(input)
  await createResolvedCreation(input)
  await createResolvedModification(input)
  await createRepairedTicket(input)
  await createReplacementTicket(input)
  await createRejectedTicket(input)
  await createPausedTicket(input)
  await createInProgressTicket(input)
}

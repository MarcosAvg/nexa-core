import {
  accessPayload,
  comment,
  creationRequest,
  requireMedia,
  requirePerson,
  requestTicket,
  start,
  type SeedTicketInput,
} from './ticket-helpers.js'
import {
  createResolvedCreation,
  createUnassignedCreation,
} from './tickets-creation.js'

async function createOpenRequests(input: SeedTicketInput): Promise<void> {
  const { admin, requester, structure, people, inventory } = input
  const lucia = requirePerson(people, 'lucia')
  const jorge = requirePerson(people, 'jorge')
  const luis = requirePerson(people, 'luis')

  await requestTicket(
    requester,
    requester.post(
      '/api/personnel',
      creationRequest(structure, {
        firstName: 'Paola',
        lastName: 'Méndez',
        employeeNumber: 'EMP-020',
        email: 'paola.mendez@nexa.example.com',
        access: {
          floorAccess: [
            {
              mediaTypeId: structure.mediaTypes.rfid,
              floorIds: [structure.floors.central1],
            },
            {
              mediaTypeId: structure.mediaTypes.credential,
              floorIds: [structure.floors.central1],
            },
          ],
          specialAccess: [
            {
              mediaTypeId: structure.mediaTypes.credential,
              specialAccessIds: [structure.parking],
            },
          ],
        },
      }),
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
    requester.post(`/api/personnel/${luis.id}/terminate`, {
      mediaAction: 'return',
    }),
  )
  await requestTicket(
    admin,
    admin.post(
      `/api/access-media/${requireMedia(inventory, 'elenaCredential')}/failure-report`,
      { description: 'Credencial sin lectura en el acceso norte' },
    ),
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

async function createResolvedModification(
  input: SeedTicketInput,
): Promise<void> {
  const { operator, people, structure } = input
  const gabriela = requirePerson(people, 'gabriela')
  const access = accessPayload(structure, 'rfid', ['central1'])
  const ticketId = await requestTicket(
    input.requester,
    input.requester.patch(`/api/personnel/${gabriela.id}`, {
      position: 'Analista senior de monitoreo',
      areaTeam: 'Monitoreo',
      access,
    }),
  )
  await start(operator, ticketId)
  await operator.post(`/api/tickets/${ticketId}/resolve`, {
    outcome: 'updated',
    changes: {
      position: 'Analista senior de monitoreo',
      areaTeam: 'Monitoreo',
      access,
    },
  })
}

async function createRepairedTicket(input: SeedTicketInput): Promise<void> {
  const { admin, inventory } = input
  const ticketId = await requestTicket(
    admin,
    admin.post(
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
    admin,
    admin.post(`/api/access-media/${oldMediaId}/failure-report`, {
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
  const ana = requirePerson(people, 'ana')
  const ticketId = await requestTicket(
    input.requester,
    input.requester.patch(`/api/personnel/${ana.id}`, {
      areaTeam: 'Monitoreo',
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
    admin,
    admin.post(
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
    admin,
    admin.post(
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
}

export async function createSeedTickets(input: SeedTicketInput): Promise<void> {
  await createOpenRequests(input)
  await createCancelledTicket(input)
  await createResolvedCreation(input)
  await createUnassignedCreation(input)
  await createResolvedModification(input)
  await createRepairedTicket(input)
  await createReplacementTicket(input)
  await createRejectedTicket(input)
  await createPausedTicket(input)
  await createInProgressTicket(input)
}

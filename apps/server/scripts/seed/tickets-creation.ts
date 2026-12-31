import { floorIdsFor } from './media-fixtures.js'
import { NEW_PERSON_REQUEST } from './people-fixtures.js'
import {
  accessPayload,
  comment,
  creationRequest,
  requireMedia,
  requestTicket,
  start,
  type SeedTicketInput,
} from './ticket-helpers.js'

export async function createResolvedCreation(
  input: SeedTicketInput,
): Promise<void> {
  const { admin, structure, inventory } = input
  const ticketId = await requestTicket(
    input.requester,
    input.requester.post(
      '/api/personnel',
      creationRequest(structure, {
        firstName: NEW_PERSON_REQUEST.firstName,
        lastName: NEW_PERSON_REQUEST.lastName,
        employeeNumber: NEW_PERSON_REQUEST.employeeNumber,
        email: NEW_PERSON_REQUEST.email,
        access: {
          floorAccess: [
            {
              mediaTypeId: structure.mediaTypes.rfid,
              floorIds: floorIdsFor(structure, ['central1', 'central2']),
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
  await comment(admin, ticketId, 'Alta validada con Recursos Humanos.')
  await start(admin, ticketId)
  await admin.post(`/api/tickets/${ticketId}/resolve`, {
    outcome: 'created',
    mediaAssignments: [
      {
        mediaTypeId: structure.mediaTypes.rfid,
        mediaId: requireMedia(inventory, 'availableRfid'),
      },
    ],
  })
}

export async function createUnassignedCreation(
  input: SeedTicketInput,
): Promise<void> {
  const { admin, structure } = input
  const ticketId = await requestTicket(
    input.requester,
    input.requester.post(
      '/api/personnel',
      creationRequest(structure, {
        firstName: 'Rosa',
        lastName: 'Delgado',
        employeeNumber: 'EMP-018',
        email: 'rosa.delgado@nexa.example.com',
        access: accessPayload(structure, 'credential', ['central1']),
      }),
    ),
  )
  await start(admin, ticketId)
  await admin.post(`/api/tickets/${ticketId}/resolve`, {
    outcome: 'created',
    note: 'No hay credenciales disponibles; se registra sin medio de acceso.',
  })
}

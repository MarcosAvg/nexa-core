import { describe, expect, it } from 'vitest'

import type {
  PersonAccessOptions,
  PersonAccessPayload,
} from '@/features/personnel'
import {
  buildRequestedAccessGroups,
  requestedTicketAccess,
} from './ticket-access-request'

const options: PersonAccessOptions = {
  buildings: [
    {
      id: 'central',
      name: 'Central',
      floors: [
        { id: 'c1', buildingId: 'central', name: 'Piso 1' },
        { id: 'c2', buildingId: 'central', name: 'Piso 2' },
      ],
      specialAccesses: [
        { id: 'sp1', buildingId: 'central', name: 'Estacionamiento' },
      ],
    },
    {
      id: 'norte',
      name: 'Norte',
      floors: [{ id: 'n1', buildingId: 'norte', name: 'Piso único' }],
      specialAccesses: [],
    },
  ],
  mediaTypes: [
    {
      id: 'rfid',
      name: 'RFID',
      color: 'blue',
      buildingIds: ['central', 'norte'],
      hasFloors: true,
    },
    {
      id: 'kone',
      name: 'KONE',
      color: 'emerald',
      buildingIds: ['central'],
      hasFloors: true,
    },
  ],
}

const access: PersonAccessPayload = {
  floorAccess: [
    { mediaTypeId: 'rfid', floorIds: ['c1', 'n1'] },
    { mediaTypeId: 'kone', floorIds: ['c2'] },
  ],
  specialAccessIds: ['sp1'],
}

describe('accesos solicitados del tiquet', () => {
  it('lee solo un payload de accesos válido', () => {
    expect(requestedTicketAccess({ access })).toEqual(access)
    expect(requestedTicketAccess({ access: { floorAccess: [] } })).toBeNull()
    expect(requestedTicketAccess({})).toBeNull()
  })
})

describe('agrupado de accesos solicitados', () => {
  it('agrupa por edificio separando pisos del mismo tipo entre edificios', () => {
    expect(buildRequestedAccessGroups(access, options)).toEqual([
      {
        buildingId: 'central',
        buildingName: 'Central',
        media: [
          {
            mediaTypeId: 'rfid',
            mediaTypeName: 'RFID',
            color: 'blue',
            floors: [{ id: 'c1', name: 'Piso 1' }],
          },
          {
            mediaTypeId: 'kone',
            mediaTypeName: 'KONE',
            color: 'emerald',
            floors: [{ id: 'c2', name: 'Piso 2' }],
          },
        ],
        specials: [{ id: 'sp1', name: 'Estacionamiento' }],
      },
      {
        buildingId: 'norte',
        buildingName: 'Norte',
        media: [
          {
            mediaTypeId: 'rfid',
            mediaTypeName: 'RFID',
            color: 'blue',
            floors: [{ id: 'n1', name: 'Piso único' }],
          },
        ],
        specials: [],
      },
    ])
  })
})

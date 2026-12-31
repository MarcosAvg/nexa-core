import { describe, expect, it } from 'vitest'

import type { Personnel } from '@/features/personnel'
import { accessDiff } from './access-diff'

const person = {
  buildingId: 'building-1',
  floorAccess: [
    {
      mediaTypeId: 'type-1',
      mediaTypeName: 'RFID',
      buildingId: 'building-1',
      buildingName: 'Central',
      floorId: 'floor-1',
      floorName: 'Piso 1',
    },
  ],
  specialAccesses: [
    {
      specialAccessId: 'special-1',
      name: 'Estacionamiento',
      mediaTypeId: 'type-1',
      mediaTypeName: 'RFID',
      buildingId: 'building-1',
      buildingName: 'Central',
    },
  ],
} as Personnel

const options = {
  buildings: [
    {
      id: 'building-1',
      name: 'Central',
      floors: [
        { id: 'floor-1', buildingId: 'building-1', name: 'Piso 1' },
        { id: 'floor-2', buildingId: 'building-1', name: 'Piso 2' },
      ],
      specialAccesses: [
        {
          id: 'special-1',
          buildingId: 'building-1',
          name: 'Estacionamiento',
        },
        { id: 'special-2', buildingId: 'building-1', name: 'Patio' },
      ],
    },
  ],
  mediaTypes: [
    {
      id: 'type-1',
      name: 'RFID',
      color: 'blue',
      buildingIds: ['building-1'],
      floorIds: ['floor-1', 'floor-2'],
      specialAccessIds: ['special-1', 'special-2'],
    },
  ],
}

describe('diferencias de accesos del tiquet', () => {
  it('lista pisos y accesos especiales agregados y quitados', () => {
    const diff = accessDiff(
      person,
      {
        floorAccess: [{ mediaTypeId: 'type-1', floorIds: ['floor-2'] }],
        specialAccess: [
          { mediaTypeId: 'type-1', specialAccessIds: ['special-2'] },
        ],
      },
      options,
    )
    expect(diff.addedFloors).toEqual(['Central · Piso 2 (RFID)'])
    expect(diff.removedFloors).toEqual(['Central · Piso 1 (RFID)'])
    expect(diff.addedSpecials).toEqual(['Central · Patio (RFID)'])
    expect(diff.removedSpecials).toEqual(['Central · Estacionamiento (RFID)'])
  })
})

import { describe, expect, it } from 'vitest'

import type { MediaType } from '../schemas'
import { mediaTypesWithAccess } from './request-media'

const type = (id: string): MediaType => ({
  id,
  name: id,
  description: null,
  color: 'blue',
  isActive: true,
  buildingIds: [],
  floorIds: [],
  specialAccessIds: [],
  requiresProgramming: false,
  requiresResponsiva: false,
  requiresIdentifier: false,
})

describe('mediaTypesWithAccess', () => {
  it('solo deja los tipos con accesos autorizados de la persona', () => {
    const result = mediaTypesWithAccess(
      {
        floorAccess: [
          {
            mediaTypeId: 'card',
            mediaTypeName: 'Tarjeta',
            buildingId: 'b',
            buildingName: 'Edificio',
            floorId: 'f',
            floorName: 'Piso 1',
          },
        ],
      },
      [type('card'), type('kone')],
    )
    expect(result.map((item) => item.id)).toEqual(['card'])
  })
})

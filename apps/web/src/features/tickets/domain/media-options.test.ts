import { describe, expect, it } from 'vitest'

import {
  filterTicketMedia,
  missingRequiredMediaTypesForAccess,
  requiredMediaTypesForAccess,
  toAvailableOption,
} from './media-options'

const firstMedia = {
  id: 'media-1',
  identifier: 'TAR-001',
  mediaTypeId: 'type-1',
  mediaTypeName: 'Tarjeta RFID',
  mediaTypeColor: 'blue',
  status: 'available',
  typeBuildingIds: ['building-1'],
  requiresProgramming: false,
  requiresResponsiva: true,
}

const media = [
  firstMedia,
  {
    ...firstMedia,
    id: 'media-2',
    identifier: 'LLA-002',
  },
]

describe('opciones de medios para resolución', () => {
  it('convierte un medio a la opción del selector general', () => {
    expect(toAvailableOption(firstMedia)).toEqual({
      id: 'media-1',
      identifier: 'TAR-001',
      label: 'TAR-001 · Tarjeta RFID',
      mediaTypeId: 'type-1',
      mediaTypeName: 'Tarjeta RFID',
      mediaTypeColor: 'blue',
      typeBuildingIds: ['building-1'],
      requiresProgramming: false,
      requiresResponsiva: true,
    })
  })

  it('filtra por folio sin distinguir mayúsculas', () => {
    const filtered = filterTicketMedia(media, 'tar')
    expect(filtered.map((item) => item.id)).toEqual(['media-1'])
    expect(filterTicketMedia(media, '')).toHaveLength(2)
  })
})

const mediaTypes = [
  {
    id: 'type-1',
    name: 'Tarjeta RFID',
    color: 'blue',
    isActive: true,
    requiresProgramming: false,
    requiresResponsiva: true,
    requiresIdentifier: true,
  },
  {
    id: 'type-2',
    name: 'Llave',
    color: 'emerald',
    isActive: true,
    requiresProgramming: false,
    requiresResponsiva: false,
    requiresIdentifier: false,
  },
]

describe('tipos de medio requeridos por accesos', () => {
  it('devuelve los tipos con pisos seleccionados respetando el catálogo', () => {
    expect(
      requiredMediaTypesForAccess(
        {
          floorAccess: [
            { mediaTypeId: 'type-2', floorIds: ['f1'] },
            { mediaTypeId: 'type-1', floorIds: [] },
          ],
          specialAccessIds: [],
        },
        mediaTypes,
      ).map((type) => type.id),
    ).toEqual(['type-2'])
  })

  it('omite los tipos que la persona ya tiene asignados', () => {
    expect(
      missingRequiredMediaTypesForAccess(
        {
          floorAccess: [
            { mediaTypeId: 'type-1', floorIds: ['f1'] },
            { mediaTypeId: 'type-2', floorIds: ['f2'] },
          ],
          specialAccessIds: [],
        },
        mediaTypes,
        ['type-1'],
      ).map((type) => type.id),
    ).toEqual(['type-2'])
  })
})

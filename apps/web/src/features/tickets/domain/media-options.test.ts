import { describe, expect, it } from 'vitest'

import { filterTicketMedia, toAvailableOption } from './media-options'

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

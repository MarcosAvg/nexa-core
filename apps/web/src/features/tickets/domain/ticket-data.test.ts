import { describe, expect, it } from 'vitest'

import { requestDataEntries, resolutionDataEntries } from './ticket-data'

describe('presentación de datos del tiquet', () => {
  it('muestra datos de alta con etiquetas legibles', () => {
    const entries = requestDataEntries('creation', {
      firstName: 'Ana',
      lastName: 'Pérez',
      email: 'ana@example.com',
    })
    expect(entries).toEqual([
      { label: 'Nombres', value: 'Ana' },
      { label: 'Apellidos', value: 'Pérez' },
      { label: 'Correo electrónico', value: 'ana@example.com' },
    ])
  })

  it('resume accesos solicitados y datos de resolución con enlaces', () => {
    const request = requestDataEntries('modification', {
      access: {
        floorAccess: [{ mediaTypeId: 'type-1', floorIds: ['floor-1'] }],
        specialAccessIds: ['special-1'],
      },
    })
    expect(request).toHaveLength(2)
    const resolution = resolutionDataEntries({
      personId: 'person-1',
      oldMediaId: 'media-1',
      replacementMediaId: 'media-2',
      oldMediaAction: 'return',
      note: 'Listo',
    })
    expect(resolution).toContainEqual({
      label: 'Persona creada',
      value: 'person-1',
      link: { kind: 'person', id: 'person-1' },
    })
    expect(resolution).toContainEqual({
      label: 'Destino del medio anterior',
      value: 'Devolver a disponibles',
    })
    expect(resolution).toContainEqual({
      label: 'Nota de resolución',
      value: 'Listo',
    })
  })
})

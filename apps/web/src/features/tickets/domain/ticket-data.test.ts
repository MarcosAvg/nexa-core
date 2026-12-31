import { describe, expect, it } from 'vitest'

import { requestDataEntries, resolutionDataEntries } from './ticket-data'

const labels = {
  units: [
    {
      id: 'unit-1',
      parentId: null,
      name: 'Dirección',
      isActive: true,
    },
  ],
  nodes: [
    {
      id: 'building-1',
      parentId: null,
      nodeTypeId: 'type-1',
      semanticKind: 'building',
      name: 'Central',
      hasAccessControl: true,
      isActive: true,
    },
    {
      id: 'floor-1',
      parentId: 'building-1',
      nodeTypeId: 'type-1',
      semanticKind: 'floor',
      name: 'Piso 1',
      hasAccessControl: true,
      isActive: true,
    },
  ],
  schedules: [
    { id: 'schedule-1', name: 'Lunes a viernes', days: [1, 2, 3, 4, 5] },
  ],
  accounts: [{ id: 'user-1', fullName: 'Ana Pérez', email: 'ana@example.com' }],
}

describe('etiquetas de solicitud', () => {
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

  it('resuelve identificadores a nombres en lugar de UUIDs', () => {
    const entries = requestDataEntries(
      'creation',
      {
        organizationalUnitId: 'unit-1',
        buildingId: 'building-1',
        baseFloorId: 'floor-1',
        scheduleId: 'schedule-1',
        userId: 'user-1',
      },
      labels,
    )
    expect(entries.map((entry) => entry.value)).toEqual([
      'Dirección',
      'Central',
      'Piso 1',
      'Lunes a viernes',
      'Ana Pérez',
    ])
    expect(entries.some((entry) => entry.value === 'unit-1')).toBe(false)
  })
})

describe('accesos solicitados', () => {
  it('describe accesos solicitados con nombres', () => {
    const entries = requestDataEntries(
      'modification',
      {
        access: {
          floorAccess: [{ mediaTypeId: 'type-1', floorIds: ['floor-1'] }],
          specialAccess: [
            { mediaTypeId: 'type-1', specialAccessIds: ['special-1'] },
          ],
        },
      },
      {
        access: {
          buildings: [
            {
              id: 'building-1',
              name: 'Central',
              floors: [
                { id: 'floor-1', buildingId: 'building-1', name: 'Piso 1' },
              ],
              specialAccesses: [
                {
                  id: 'special-1',
                  buildingId: 'building-1',
                  name: 'Estacionamiento',
                },
              ],
            },
          ],
          mediaTypes: [
            {
              id: 'type-1',
              name: 'RFID',
              color: 'blue',
              buildingIds: ['building-1'],
              floorIds: ['floor-1'],
              specialAccessIds: ['special-1'],
            },
          ],
        },
      },
    )
    expect(entries).toEqual([
      {
        label: 'Pisos por tipo de medio',
        value: 'RFID: Central · Piso 1',
      },
      {
        label: 'Accesos especiales por tipo de medio',
        value: 'RFID: Central · Estacionamiento',
      },
    ])
  })
})

describe('accesos en alta', () => {
  it('muestra datos y accesos juntos en un alta', () => {
    const entries = requestDataEntries(
      'creation',
      {
        firstName: 'Ana',
        lastName: 'Pérez',
        access: {
          floorAccess: [{ mediaTypeId: 'type-1', floorIds: ['floor-1'] }],
          specialAccess: [
            { mediaTypeId: 'type-1', specialAccessIds: ['special-1'] },
          ],
        },
      },
      {
        access: {
          buildings: [
            {
              id: 'building-1',
              name: 'Central',
              floors: [
                { id: 'floor-1', buildingId: 'building-1', name: 'Piso 1' },
              ],
              specialAccesses: [
                {
                  id: 'special-1',
                  buildingId: 'building-1',
                  name: 'Estacionamiento',
                },
              ],
            },
          ],
          mediaTypes: [
            {
              id: 'type-1',
              name: 'RFID',
              color: 'blue',
              buildingIds: ['building-1'],
              floorIds: ['floor-1'],
              specialAccessIds: ['special-1'],
            },
          ],
        },
      },
    )
    expect(entries).toEqual([
      { label: 'Nombres', value: 'Ana' },
      { label: 'Apellidos', value: 'Pérez' },
      { label: 'Pisos por tipo de medio', value: 'RFID: Central · Piso 1' },
      {
        label: 'Accesos especiales por tipo de medio',
        value: 'RFID: Central · Estacionamiento',
      },
    ])
  })
})

describe('datos de resolución del tiquet', () => {
  it('muestra enlaces y etiquetas legibles', () => {
    const resolution = resolutionDataEntries({
      personId: 'person-1',
      oldMediaId: 'media-1',
      replacementMediaId: 'media-2',
      oldMediaAction: 'return',
      note: 'Listo',
    })
    expect(resolution).toContainEqual({
      label: 'Persona creada',
      value: 'Ver persona',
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

  it('nombra medios y cambios aplicados', () => {
    const resolution = resolutionDataEntries(
      { mediaId: 'media-1', changes: { position: 'Jefa' } },
      {
        media: [{ id: 'media-1', identifier: 'MED-1', mediaTypeName: 'RFID' }],
      },
    )
    expect(resolution).toContainEqual({
      label: 'Medio',
      value: 'MED-1 · RFID',
      link: { kind: 'media', id: 'media-1' },
    })
    expect(resolution).toContainEqual({
      label: 'Puesto o función',
      value: 'Jefa',
    })
  })

  it('resuelve el tipo de medio solicitado en una asignación', () => {
    const entries = requestDataEntries(
      'assignment',
      { mediaTypeId: 'type-1' },
      { mediaTypes: [{ id: 'type-1', name: 'Tarjeta RFID' }] },
    )
    expect(entries).toEqual([{ label: 'Tipo de medio', value: 'Tarjeta RFID' }])
  })
})

describe('medios asignados en resolución', () => {
  it('muestra los medios asignados al resolver un alta', () => {
    const resolution = resolutionDataEntries(
      {
        personId: 'person-1',
        mediaAssignments: [
          { mediaTypeId: 'type-1', mediaId: 'media-1', assignmentId: 'a-1' },
        ],
      },
      {
        media: [
          { id: 'media-1', identifier: 'TAR-001', mediaTypeName: 'RFID' },
        ],
      },
    )
    expect(resolution).toContainEqual({
      label: 'Medio asignado',
      value: 'TAR-001 · RFID',
      link: { kind: 'media', id: 'media-1' },
    })
  })
})

describe('solicitud de reposición de solicitante', () => {
  it('muestra el medio anterior y el motivo', () => {
    const entries = requestDataEntries(
      'replacement',
      { oldMediaId: 'media-1', reason: 'loss' },
      {
        media: [
          { id: 'media-1', identifier: 'OLD-1', mediaTypeName: 'Tarjeta RFID' },
        ],
      },
    )
    expect(entries).toEqual([
      { label: 'Medio anterior', value: 'OLD-1 · Tarjeta RFID' },
      { label: 'Motivo de reposición', value: 'Pérdida' },
    ])
  })
})

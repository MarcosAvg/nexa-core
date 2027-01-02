import { describe, expect, it } from 'vitest'

import type { ProvisionalEntry, ProvisionalOptions } from '../schemas'
import {
  activeBuildings,
  buildingFloors,
  createEntryPayload,
  editableBuildings,
  personDetails,
  personLocation,
  personSearchTerm,
  updateEntryPayload,
  unitOptions,
} from './entry-form'

const options: ProvisionalOptions = {
  buildings: [
    {
      id: 'b1',
      name: 'Central',
      isActive: true,
      referenceMediaTypeIds: ['mt1'],
      floors: [
        { id: 'f1', name: 'Piso 1', isActive: true },
        { id: 'f2', name: 'Piso 2', isActive: false },
      ],
    },
    {
      id: 'b2',
      name: 'Sin referencia',
      isActive: true,
      referenceMediaTypeIds: [],
      floors: [],
    },
    {
      id: 'b3',
      name: 'Inactivo',
      isActive: false,
      referenceMediaTypeIds: ['mt1'],
      floors: [],
    },
  ],
  mediaTypes: [],
  reasons: [{ id: 'r1', name: 'Motivo', sortOrder: null }],
  organizationalUnits: [{ id: 'u1', name: 'Unidad 1' }],
}

const person = {
  id: 'p1',
  fullName: 'Ana Pérez',
  firstName: 'Ana',
  lastName: 'Pérez',
  employeeNumber: null,
  organizationalUnitId: 'u1',
  organizationalUnitName: 'Unidad 1',
  buildingId: 'b1',
  baseFloorId: 'f2',
}

const entry: ProvisionalEntry = {
  id: 'e1',
  personId: null,
  personName: 'Visitante Externo',
  firstName: 'Visitante',
  lastName: 'Externo',
  employeeNumber: 'EXT-1',
  organizationalUnitId: 'u1',
  organizationalUnitName: 'Unidad 1',
  buildingId: 'b1',
  buildingName: 'Central',
  floorId: 'f1',
  floorName: 'Piso 1',
  mediaTypeId: null,
  mediaTypeName: null,
  reasonId: 'r1',
  reasonName: 'Motivo',
  comments: null,
  statusAtRegistration: 'without_media',
  passId: null,
  recordedById: 'op1',
  recordedByName: 'Operador',
  recordedAt: '2026-12-01T15:00:00.000Z',
}

const external = {
  firstName: ' Ana ',
  lastName: ' Externo ',
  employeeNumber: ' ',
  organizationalUnitId: 'u1',
}

const basePayload = {
  buildingId: 'b1',
  floorId: 'f1',
  reasonId: 'r1',
  comments: ' ',
}

describe('entry-form · edificios y persona', () => {
  it('filtra edificios activos con referencia y conserva el piso actual', () => {
    expect(activeBuildings(options).map((b) => b.id)).toEqual(['b1'])
    expect(editableBuildings(options, 'b3').map((b) => b.id)).toEqual([
      'b1',
      'b3',
    ])
    expect(buildingFloors(options.buildings[0], 'f2').map((f) => f.id)).toEqual(
      ['f1', 'f2'],
    )
    expect(buildingFloors(options.buildings[0]).map((f) => f.id)).toEqual([
      'f1',
    ])
  })

  it('precarga ubicación y datos de la persona', () => {
    expect(personLocation(person, options)).toEqual({
      buildingId: 'b1',
      floorId: 'f1',
    })
    expect(personDetails(person)).toEqual({
      firstName: 'Ana',
      lastName: 'Pérez',
      employeeNumber: '',
      organizationalUnitId: 'u1',
    })
  })

  it('arma el término de búsqueda por nombre o empleado', () => {
    expect(
      personSearchTerm({
        firstName: ' Ana ',
        lastName: '',
        employeeNumber: '',
      }),
    ).toBe('Ana')
    expect(personSearchTerm(person)).toBe('Ana Pérez')
    expect(
      personSearchTerm({
        firstName: '',
        lastName: '',
        employeeNumber: ' EMP-1 ',
      }),
    ).toBe('EMP-1')
  })
})

describe('entry-form · payloads de alta', () => {
  it('vincula a la persona sin enviar datos externos', () => {
    expect(
      createEntryPayload({
        person,
        external: { ...external, firstName: ' Ignorado ' },
        ...basePayload,
      }),
    ).toEqual({
      buildingId: 'b1',
      floorId: 'f1',
      reasonId: 'r1',
      comments: null,
      personId: 'p1',
    })
  })

  it('envía datos externos cuando no hay persona vinculada', () => {
    expect(
      createEntryPayload({
        person: null,
        external,
        ...basePayload,
      }),
    ).toEqual({
      buildingId: 'b1',
      floorId: 'f1',
      reasonId: 'r1',
      comments: null,
      external: {
        firstName: 'Ana',
        lastName: 'Externo',
        employeeNumber: null,
        organizationalUnitId: 'u1',
      },
    })
  })
})

describe('entry-form · payloads de edición', () => {
  it('conserva la unidad actual y actualiza solo datos externos', () => {
    expect(
      unitOptions(options, { id: 'u2', name: 'Unidad 2' }).map((u) => u.id),
    ).toEqual(['u2', 'u1'])
    expect(
      updateEntryPayload({
        entry: { ...entry, personId: 'p1' },
        buildingId: 'b1',
        floorId: 'f1',
        reasonId: 'r1',
        comments: 'Corregido',
        external: { ...external, firstName: 'Ignorado' },
      }),
    ).toEqual({
      buildingId: 'b1',
      floorId: 'f1',
      reasonId: 'r1',
      comments: 'Corregido',
    })
    expect(
      updateEntryPayload({
        entry,
        buildingId: 'b1',
        floorId: 'f1',
        reasonId: 'r1',
        comments: '',
        external: {
          firstName: ' Nuevo ',
          lastName: ' Visitante ',
          employeeNumber: 'EXT-2',
          organizationalUnitId: 'u1',
        },
      }),
    ).toMatchObject({
      comments: null,
      external: {
        firstName: 'Nuevo',
        lastName: 'Visitante',
        employeeNumber: 'EXT-2',
      },
    })
  })
})

import { describe, expect, it } from 'vitest'

import type { PersonAccessOptions, Personnel } from '../schemas'
import {
  accessBuildings,
  accessPayloadFromPerson,
  accessPayloadToSelections,
  accessRequiredMediaTypeIds,
  accessSelectionsToPayload,
  accessSummary,
  clearBuildingAccess,
  emptyAccessPayload,
  initialActiveBuildingIds,
  initialFloorSelection,
  initialSpecialSelection,
  mediaTypesForBuilding,
  removeMediaTypeFloors,
  sameAccessPayload,
  selectedCountForBuilding,
  setTypeFloors,
} from './person-access'

const floor = (buildingId: string, id: string, name: string) => ({
  id,
  buildingId,
  name,
})

const options: PersonAccessOptions = {
  buildings: [
    {
      id: 'building-a',
      name: 'Edificio A',
      floors: [
        floor('building-a', 'floor-a1', 'Piso 1'),
        floor('building-a', 'floor-a2', 'Piso 2'),
      ],
      specialAccesses: [floor('building-a', 'special-a', 'Estacionamiento')],
    },
    {
      id: 'building-b',
      name: 'Edificio B',
      floors: [floor('building-b', 'floor-b1', 'Piso único')],
      specialAccesses: [],
    },
    {
      id: 'building-empty',
      name: 'Sin ubicaciones',
      floors: [],
      specialAccesses: [],
    },
  ],
  mediaTypes: [
    {
      id: 'card',
      name: 'Tarjeta',
      color: 'blue',
      buildingIds: ['building-a', 'building-b'],
      hasFloors: true,
    },
    {
      id: 'credential',
      name: 'Credencial',
      color: 'emerald',
      buildingIds: ['building-a'],
      hasFloors: true,
    },
    {
      id: 'qr',
      name: 'QR',
      color: 'slate',
      buildingIds: ['building-a'],
      hasFloors: false,
    },
  ],
}

describe('accesos autorizados de personal', () => {
  it('agrupa los pisos existentes por tipo de medio y recoge especiales', () => {
    expect(
      initialFloorSelection([
        {
          mediaTypeId: 'card',
          mediaTypeName: 'Tarjeta',
          floorId: 'floor-a1',
          floorName: 'Piso 1',
          buildingId: 'building-a',
          buildingName: 'Edificio A',
        },
        {
          mediaTypeId: 'card',
          mediaTypeName: 'Tarjeta',
          floorId: 'floor-b1',
          floorName: 'Piso único',
          buildingId: 'building-b',
          buildingName: 'Edificio B',
        },
      ]),
    ).toEqual({ card: ['floor-a1', 'floor-b1'] })
    expect(
      initialSpecialSelection([
        {
          specialAccessId: 'special-a',
          name: 'Estacionamiento',
          buildingId: 'building-a',
          buildingName: 'Edificio A',
        },
      ]),
    ).toEqual(['special-a'])
  })

  it('solo ofrece tipos que habilitan pisos y aplican al edificio', () => {
    const buildingA = options.buildings[0]!
    expect(
      mediaTypesForBuilding(options, buildingA).map((type) => type.id),
    ).toEqual(['card', 'credential'])
  })

  it('omite edificios sin ubicaciones seleccionables', () => {
    expect(accessBuildings(options).map((building) => building.id)).toEqual([
      'building-a',
      'building-b',
    ])
  })

  it('muestra solo los edificios que ya tienen selección', () => {
    expect(
      initialActiveBuildingIds(options, { card: ['floor-b1'] }, []),
    ).toEqual(['building-b'])
    expect(initialActiveBuildingIds(options, {}, [])).toEqual([])
  })
})

describe('selección y resumen de accesos', () => {
  it('cuenta solo las selecciones que pertenecen al edificio', () => {
    const buildingA = options.buildings[0]!
    expect(
      selectedCountForBuilding(
        buildingA,
        mediaTypesForBuilding(options, buildingA),
        { card: ['floor-a1', 'floor-b1'], credential: ['floor-a2'] },
        ['special-a'],
      ),
    ).toBe(3)
    expect(
      selectedCountForBuilding(
        buildingA,
        mediaTypesForBuilding(options, buildingA),
        { card: ['floor-a1'], credential: ['floor-a1'] },
        [],
      ),
    ).toBe(1)
  })

  it('agrega o quita pisos de un tipo sin tocar otros edificios', () => {
    const selection = { card: ['floor-b1'] }
    expect(
      setTypeFloors(selection, 'card', ['floor-a1', 'floor-a2'], true),
    ).toEqual({ card: ['floor-b1', 'floor-a1', 'floor-a2'] })
    expect(
      setTypeFloors(
        { card: ['floor-a1', 'floor-b1'] },
        'card',
        ['floor-a1'],
        false,
      ),
    ).toEqual({ card: ['floor-b1'] })
  })

  it('limpia un edificio sin afectar el mismo tipo en otros edificios', () => {
    const buildingA = options.buildings[0]!
    expect(
      clearBuildingAccess(
        options,
        buildingA,
        { card: ['floor-a1', 'floor-b1'], credential: ['floor-a2'] },
        ['special-a'],
      ),
    ).toEqual({
      floors: { card: ['floor-b1'], credential: [] },
      specials: [],
    })
  })

  it('resume selecciones y edificios con acceso', () => {
    expect(
      accessSummary(options, { card: ['floor-a1', 'floor-b1'] }, ['special-a']),
    ).toEqual({ total: 3, buildings: 2 })
    expect(accessSummary(options, {}, [])).toEqual({
      total: 0,
      buildings: 0,
    })
  })
})

describe('payload de accesos', () => {
  const person = {
    floorAccess: [
      {
        mediaTypeId: 'card',
        mediaTypeName: 'Tarjeta',
        floorId: 'floor-a1',
        floorName: 'Piso 1',
        buildingId: 'building-a',
        buildingName: 'Edificio A',
      },
      {
        mediaTypeId: 'card',
        mediaTypeName: 'Tarjeta',
        floorId: 'floor-a1',
        floorName: 'Piso 1',
        buildingId: 'building-a',
        buildingName: 'Edificio A',
      },
    ],
    specialAccesses: [
      {
        specialAccessId: 'special-a',
        name: 'Estacionamiento',
        buildingId: 'building-a',
        buildingName: 'Edificio A',
      },
    ],
  } as unknown as Personnel

  it('convierte los accesos de la persona en payload agrupado y sin duplicados', () => {
    expect(accessPayloadFromPerson(person)).toEqual({
      floorAccess: [{ mediaTypeId: 'card', floorIds: ['floor-a1'] }],
      specialAccessIds: ['special-a'],
    })
  })

  it('compara payloads sin importar el orden', () => {
    expect(
      sameAccessPayload(
        {
          floorAccess: [{ mediaTypeId: 'card', floorIds: ['a', 'b'] }],
          specialAccessIds: ['s1', 's2'],
        },
        {
          floorAccess: [{ mediaTypeId: 'card', floorIds: ['b', 'a'] }],
          specialAccessIds: ['s2', 's1'],
        },
      ),
    ).toBe(true)
    expect(
      sameAccessPayload(emptyAccessPayload(), {
        floorAccess: [{ mediaTypeId: 'card', floorIds: ['a'] }],
        specialAccessIds: [],
      }),
    ).toBe(false)
  })
})

describe('medios requeridos y baja de pisos', () => {
  it('deriva los tipos de medio con pisos seleccionados', () => {
    expect(
      accessRequiredMediaTypeIds({
        floorAccess: [
          { mediaTypeId: 'card', floorIds: ['f1'] },
          { mediaTypeId: 'qr', floorIds: [] },
        ],
        specialAccessIds: [],
      }),
    ).toEqual(['card'])
  })

  it('quita los pisos de un tipo sin tocar especiales', () => {
    expect(
      removeMediaTypeFloors(
        {
          floorAccess: [
            { mediaTypeId: 'card', floorIds: ['f1'] },
            { mediaTypeId: 'kone', floorIds: ['f1'] },
          ],
          specialAccessIds: ['s1'],
        },
        'card',
      ),
    ).toEqual({
      floorAccess: [{ mediaTypeId: 'kone', floorIds: ['f1'] }],
      specialAccessIds: ['s1'],
    })
  })
})

describe('conversión entre payload y selecciones', () => {
  it('convierte entre payload y selecciones', () => {
    const selections = accessPayloadToSelections({
      floorAccess: [{ mediaTypeId: 'card', floorIds: ['f1'] }],
      specialAccessIds: ['s1'],
    })
    expect(selections).toEqual({ floors: { card: ['f1'] }, specials: ['s1'] })
    expect(
      accessSelectionsToPayload({ card: ['f1'], empty: [] }, ['s1']),
    ).toEqual({
      floorAccess: [{ mediaTypeId: 'card', floorIds: ['f1'] }],
      specialAccessIds: ['s1'],
    })
  })
})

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
  setTypeSpecials,
} from './person-access'

const item = (buildingId: string, id: string, name: string) => ({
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
        item('building-a', 'floor-a1', 'Piso 1'),
        item('building-a', 'floor-a2', 'Piso 2'),
      ],
      specialAccesses: [
        item('building-a', 'special-a', 'Estacionamiento'),
        item('building-a', 'special-b', 'Patio'),
      ],
    },
    {
      id: 'building-b',
      name: 'Edificio B',
      floors: [item('building-b', 'floor-b1', 'Piso único')],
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
      floorIds: ['floor-a1', 'floor-a2', 'floor-b1'],
      specialAccessIds: ['special-a'],
    },
    {
      id: 'credential',
      name: 'Credencial',
      color: 'emerald',
      buildingIds: ['building-a'],
      floorIds: ['floor-a2'],
      specialAccessIds: ['special-a', 'special-b'],
    },
    {
      id: 'qr',
      name: 'QR',
      color: 'slate',
      buildingIds: ['building-a'],
      floorIds: [],
      specialAccessIds: ['special-b'],
    },
  ],
}

const accessItem = (mediaTypeId: string) => ({
  mediaTypeId,
  mediaTypeName: mediaTypeId,
  buildingId: 'building-a',
  buildingName: 'Edificio A',
})

describe('selección inicial de accesos', () => {
  it('agrupa pisos y accesos especiales por tipo de medio', () => {
    expect(
      initialFloorSelection([
        { ...accessItem('card'), floorId: 'floor-a1', floorName: 'Piso 1' },
        { ...accessItem('card'), floorId: 'floor-b1', floorName: 'Piso único' },
      ]),
    ).toEqual({ card: ['floor-a1', 'floor-b1'] })
    expect(
      initialSpecialSelection([
        {
          ...accessItem('card'),
          specialAccessId: 'special-a',
          name: 'Estacionamiento',
        },
        { ...accessItem('qr'), specialAccessId: 'special-b', name: 'Patio' },
      ]),
    ).toEqual({ card: ['special-a'], qr: ['special-b'] })
  })
})

describe('tipos y edificios configurables', () => {
  it('solo ofrece tipos con destinos permitidos en el edificio', () => {
    const buildingA = options.buildings[0]!
    expect(
      mediaTypesForBuilding(options, buildingA).map((type) => type.id),
    ).toEqual(['card', 'credential', 'qr'])
  })

  it('omite edificios sin destinos seleccionables', () => {
    expect(accessBuildings(options).map((building) => building.id)).toEqual([
      'building-a',
      'building-b',
    ])
  })

  it('muestra solo los edificios que ya tienen selección', () => {
    expect(
      initialActiveBuildingIds(options, { card: ['floor-b1'] }, {}),
    ).toEqual(['building-b'])
    expect(
      initialActiveBuildingIds(options, {}, { qr: ['special-b'] }),
    ).toEqual(['building-a'])
    expect(initialActiveBuildingIds(options, {}, {})).toEqual([])
  })
})

describe('selección de accesos por tipo', () => {
  it('cuenta las selecciones permitidas de cada tipo', () => {
    const buildingA = options.buildings[0]!
    expect(
      selectedCountForBuilding(
        buildingA,
        mediaTypesForBuilding(options, buildingA),
        { card: ['floor-a1', 'floor-b1'], credential: ['floor-a2'] },
        { card: ['special-a'], credential: ['special-a'] },
      ),
    ).toBe(3)
  })

  it('ignora selecciones que no pertenecen al edificio', () => {
    const buildingA = options.buildings[0]!
    expect(
      selectedCountForBuilding(
        buildingA,
        mediaTypesForBuilding(options, buildingA),
        { card: ['floor-a1'], credential: ['floor-a1'] },
        { card: ['special-b'] },
      ),
    ).toBe(1)
  })

  it('agrega o quita destinos de un tipo sin tocar otros edificios', () => {
    expect(
      setTypeFloors(
        { card: ['floor-b1'] },
        'card',
        ['floor-a1', 'floor-a2'],
        true,
      ),
    ).toEqual({ card: ['floor-b1', 'floor-a1', 'floor-a2'] })
    expect(
      setTypeFloors(
        { card: ['floor-a1', 'floor-b1'] },
        'card',
        ['floor-a1'],
        false,
      ),
    ).toEqual({ card: ['floor-b1'] })
    expect(setTypeSpecials({}, 'qr', ['special-b'], true)).toEqual({
      qr: ['special-b'],
    })
  })
})

describe('limpieza y resumen de accesos', () => {
  it('limpia un edificio sin afectar el mismo tipo en otros edificios', () => {
    const buildingA = options.buildings[0]!
    expect(
      clearBuildingAccess(
        options,
        buildingA,
        { card: ['floor-a1', 'floor-b1'], credential: ['floor-a2'] },
        { card: ['special-a'], qr: ['special-b'] },
      ),
    ).toEqual({
      floors: { card: ['floor-b1'], credential: [] },
      specials: { card: [], qr: [] },
    })
  })

  it('resume selecciones y edificios con acceso', () => {
    expect(
      accessSummary(
        options,
        { card: ['floor-a1', 'floor-b1'] },
        { card: ['special-a'] },
      ),
    ).toEqual({ total: 3, buildings: 2 })
    expect(accessSummary(options, {}, {})).toEqual({ total: 0, buildings: 0 })
  })
})

describe('payload de accesos', () => {
  const person = {
    floorAccess: [
      { ...accessItem('card'), floorId: 'floor-a1', floorName: 'Piso 1' },
      { ...accessItem('card'), floorId: 'floor-a1', floorName: 'Piso 1' },
    ],
    specialAccesses: [
      {
        ...accessItem('credential'),
        specialAccessId: 'special-a',
        name: 'Estacionamiento',
      },
    ],
  } as unknown as Personnel

  it('convierte los accesos de la persona en payload agrupado y sin duplicados', () => {
    expect(accessPayloadFromPerson(person)).toEqual({
      floorAccess: [{ mediaTypeId: 'card', floorIds: ['floor-a1'] }],
      specialAccess: [
        { mediaTypeId: 'credential', specialAccessIds: ['special-a'] },
      ],
    })
  })

  it('compara payloads sin importar el orden', () => {
    expect(
      sameAccessPayload(
        {
          floorAccess: [{ mediaTypeId: 'card', floorIds: ['a', 'b'] }],
          specialAccess: [
            { mediaTypeId: 'qr', specialAccessIds: ['s1', 's2'] },
          ],
        },
        {
          floorAccess: [{ mediaTypeId: 'card', floorIds: ['b', 'a'] }],
          specialAccess: [
            { mediaTypeId: 'qr', specialAccessIds: ['s2', 's1'] },
          ],
        },
      ),
    ).toBe(true)
    expect(
      sameAccessPayload(emptyAccessPayload(), {
        floorAccess: [{ mediaTypeId: 'card', floorIds: ['a'] }],
        specialAccess: [],
      }),
    ).toBe(false)
  })
})

describe('medios requeridos y baja de accesos', () => {
  it('deriva los tipos con pisos o accesos especiales seleccionados', () => {
    expect(
      accessRequiredMediaTypeIds({
        floorAccess: [
          { mediaTypeId: 'card', floorIds: ['f1'] },
          { mediaTypeId: 'qr', floorIds: [] },
        ],
        specialAccess: [
          { mediaTypeId: 'qr', specialAccessIds: ['s1'] },
          { mediaTypeId: 'kone', specialAccessIds: [] },
        ],
      }),
    ).toEqual(['card', 'qr'])
  })

  it('quita los accesos de un tipo sin tocar otros', () => {
    expect(
      removeMediaTypeFloors(
        {
          floorAccess: [
            { mediaTypeId: 'card', floorIds: ['f1'] },
            { mediaTypeId: 'kone', floorIds: ['f1'] },
          ],
          specialAccess: [
            { mediaTypeId: 'card', specialAccessIds: ['s1'] },
            { mediaTypeId: 'kone', specialAccessIds: ['s2'] },
          ],
        },
        'card',
      ),
    ).toEqual({
      floorAccess: [{ mediaTypeId: 'kone', floorIds: ['f1'] }],
      specialAccess: [{ mediaTypeId: 'kone', specialAccessIds: ['s2'] }],
    })
  })
})

describe('conversión entre payload y selecciones', () => {
  it('convierte entre payload y selecciones', () => {
    expect(
      accessPayloadToSelections({
        floorAccess: [{ mediaTypeId: 'card', floorIds: ['f1'] }],
        specialAccess: [{ mediaTypeId: 'card', specialAccessIds: ['s1'] }],
      }),
    ).toEqual({ floors: { card: ['f1'] }, specials: { card: ['s1'] } })
    expect(
      accessSelectionsToPayload({ card: ['f1'], empty: [] }, { card: ['s1'] }),
    ).toEqual({
      floorAccess: [{ mediaTypeId: 'card', floorIds: ['f1'] }],
      specialAccess: [{ mediaTypeId: 'card', specialAccessIds: ['s1'] }],
    })
  })
})

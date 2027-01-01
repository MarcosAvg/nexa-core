import { describe, expect, it } from 'vitest'

import { buildingFloorGroups, unitsByBuildingGroups } from './chart-data'

const buildings = [
  { buildingId: 'b1', buildingName: 'Central', total: 5, active: 4 },
  { buildingId: 'b2', buildingName: 'Norte', total: 2, active: 2 },
]

const floors = [
  {
    buildingId: 'b1',
    buildingName: 'Central',
    floorId: 'f1',
    floorName: 'Piso 1',
    total: 3,
  },
  {
    buildingId: 'b1',
    buildingName: 'Central',
    floorId: 'f2',
    floorName: 'Piso 2',
    total: 2,
  },
  {
    buildingId: 'b2',
    buildingName: 'Norte',
    floorId: 'f3',
    floorName: 'Piso 1',
    total: 2,
  },
]

const unitsByBuilding = [
  {
    buildingId: 'b1',
    buildingName: 'Central',
    units: [
      { unitId: 'u1', unitName: 'Sistemas', total: 2 },
      { unitId: 'u2', unitName: 'Operaciones', total: 1 },
    ],
  },
  {
    buildingId: 'b2',
    buildingName: 'Norte',
    units: [{ unitId: 'u1', unitName: 'Sistemas', total: 4 }],
  },
]

describe('datos para listas de estructura', () => {
  it('agrupa los pisos de cada edificio con su porcentaje', () => {
    const result = buildingFloorGroups({
      byBuilding: buildings,
      byFloor: floors,
    })
    expect(result).toEqual([
      {
        id: 'b1',
        label: 'Central',
        total: 5,
        items: [
          { id: 'f1', label: 'Piso 1', total: 3, percent: 60 },
          { id: 'f2', label: 'Piso 2', total: 2, percent: 40 },
        ],
      },
      {
        id: 'b2',
        label: 'Norte',
        total: 2,
        items: [{ id: 'f3', label: 'Piso 1', total: 2, percent: 100 }],
      },
    ])
  })

  it('agrupa las unidades por edificio con el total como suma', () => {
    const result = unitsByBuildingGroups({ unitsByBuilding })
    expect(result).toEqual([
      {
        id: 'b1',
        label: 'Central',
        total: 3,
        items: [
          { id: 'u1', label: 'Sistemas', total: 2, percent: 67 },
          { id: 'u2', label: 'Operaciones', total: 1, percent: 33 },
        ],
      },
      {
        id: 'b2',
        label: 'Norte',
        total: 4,
        items: [{ id: 'u1', label: 'Sistemas', total: 4, percent: 100 }],
      },
    ])
  })
})

describe('porcentajes con total cero', () => {
  it('usa porcentaje cero cuando el total del edificio es cero', () => {
    const floorsResult = buildingFloorGroups({
      byBuilding: [
        { buildingId: 'b1', buildingName: 'Central', total: 0, active: 0 },
      ],
      byFloor: [
        {
          buildingId: 'b1',
          buildingName: 'Central',
          floorId: 'f1',
          floorName: 'Piso 1',
          total: 0,
        },
      ],
    })
    const unitsResult = unitsByBuildingGroups({
      unitsByBuilding: [
        {
          buildingId: 'b1',
          buildingName: 'Central',
          units: [{ unitId: 'u1', unitName: 'Sistemas', total: 0 }],
        },
      ],
    })
    expect(floorsResult[0]?.items[0]?.percent).toBe(0)
    expect(unitsResult[0]?.items[0]?.percent).toBe(0)
  })
})

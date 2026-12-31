import { describe, expect, it } from 'vitest'

import { buildingFloorChart, chartColor, unitsChart } from './chart-data'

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

describe('datos para gráficas de estructura', () => {
  it('cicla la paleta de gráficas de shadcn', () => {
    expect(chartColor(0)).toBe('var(--chart-1)')
    expect(chartColor(5)).toBe('var(--chart-1)')
    expect(chartColor(6)).toBe('var(--chart-2)')
  })

  it('apila los pisos de cada edificio en una sola fila', () => {
    const result = buildingFloorChart({
      byBuilding: buildings,
      byFloor: floors,
    })
    expect(result.floors).toHaveLength(3)
    expect(result.rows).toEqual([
      { name: 'Central', total: 5, floor0: 3, floor1: 2 },
      { name: 'Norte', total: 2, floor2: 2 },
    ])
  })

  it('genera una serie por unidad con claves únicas y total por edificio', () => {
    const result = unitsChart({ unitsByBuilding })
    expect(result.units.map((unit) => unit.key)).toEqual([
      'unit0',
      'unit1',
      'unit2',
    ])
    expect(result.rows).toEqual([
      { name: 'Central', total: 3, unit0: 2, unit1: 1 },
      { name: 'Norte', total: 4, unit2: 4 },
    ])
  })
})

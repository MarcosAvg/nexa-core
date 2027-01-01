import { describe, expect, it } from 'vitest'

import type { PersonnelGrowth } from '../schemas'
import { formatGrowthPercent, growthPeriodLabel, growthRows } from './growth'

const sample: PersonnelGrowth = {
  startDate: '2025-02-01',
  endDate: '2025-02-28',
  minCreatedDate: '2025-01-10',
  totals: { initial: 2, final: 3, increment: 1, percent: 50 },
  byUnit: [
    {
      id: 'unit-1',
      name: 'Dirección General',
      initial: 1,
      final: 2,
      increment: 1,
      percent: 100,
      buildings: ['Edificio Central'],
    },
  ],
  byBuilding: [
    {
      id: 'building-1',
      name: 'Edificio Central',
      initial: 1,
      final: 2,
      increment: 1,
      percent: 100,
    },
  ],
  byFloor: [
    {
      buildingId: 'building-1',
      buildingName: 'Edificio Central',
      floorId: 'floor-1',
      floorName: 'Piso 1',
      initial: 1,
      final: 2,
      increment: 1,
      percent: 100,
    },
  ],
}

describe('helpers de crecimiento', () => {
  it('formatea porcentajes nulos y con un decimal', () => {
    expect(formatGrowthPercent(null)).toBe('—')
    expect(formatGrowthPercent(12.5)).toBe('12.5%')
    expect(formatGrowthPercent(50)).toBe('50.0%')
  })

  it('arma la etiqueta del periodo', () => {
    expect(growthPeriodLabel(sample)).toBe('Del 2025-02-01 al 2025-02-28')
  })

  it('convierte los desgloses en filas con delta y etiqueta', () => {
    expect(growthRows(sample, 'unit')).toEqual([
      {
        id: 'unit-1',
        label: 'Dirección General',
        initial: 1,
        final: 2,
        increment: 1,
        percent: 100,
        detail: ['Edificio Central'],
      },
    ])
    expect(growthRows(sample, 'building')).toEqual([
      {
        id: 'building-1',
        label: 'Edificio Central',
        initial: 1,
        final: 2,
        increment: 1,
        percent: 100,
      },
    ])
    expect(growthRows(sample, 'floor')).toEqual([
      {
        id: 'floor-1',
        label: 'Edificio Central · Piso 1',
        initial: 1,
        final: 2,
        increment: 1,
        percent: 100,
      },
    ])
  })
})

import { describe, expect, it } from 'vitest'

import type { MediaUsagePreview } from '../schemas'
import {
  filteredMatchedRows,
  formatUsageAverage,
  usageLevelLabels,
  usageLevelTone,
  usageUnitOptions,
} from './usage'

const preview: MediaUsagePreview = {
  mediaType: { id: 'type-1', name: 'Credencial' },
  threshold: 10,
  totalRows: 3,
  uniqueFolios: 2,
  matchedCount: 2,
  unmatchedCount: 0,
  totalUses: 25,
  averageUses: 12.5,
  lowUseCount: 1,
  noUseCount: 0,
  duplicates: [],
  matched: [
    {
      personId: 'person-1',
      firstName: 'Ana',
      lastName: 'Pérez',
      employeeNumber: '100',
      email: null,
      organizationalUnitId: 'unit-1',
      organizationalUnitName: 'Dirección',
      buildingId: 'building-1',
      buildingName: 'Central',
      baseFloorId: 'floor-1',
      baseFloorName: 'Piso 1',
      administrativeStatus: 'active',
      mediaId: 'media-1',
      mediaIdentifier: 'MED-1',
      mediaStatus: 'delivered',
      count: 20,
      daysInactive: 2,
      usageLevel: 'moderado',
    },
    {
      personId: 'person-2',
      firstName: 'Luis',
      lastName: 'Gómez',
      employeeNumber: null,
      email: null,
      organizationalUnitId: 'unit-2',
      organizationalUnitName: 'Operaciones',
      buildingId: 'building-1',
      buildingName: 'Central',
      baseFloorId: 'floor-1',
      baseFloorName: 'Piso 1',
      administrativeStatus: 'active',
      mediaId: 'media-2',
      mediaIdentifier: 'MED-2',
      mediaStatus: 'delivered',
      count: 5,
      daysInactive: 8,
      usageLevel: 'bajo',
    },
  ],
  unmatched: [],
  units: [
    { unitId: 'unit-1', unitName: 'Dirección', matchedCount: 1 },
    { unitId: 'unit-2', unitName: 'Operaciones', matchedCount: 1 },
  ],
}

describe('etiquetas y tonos de nivel de uso', () => {
  it('traduce cada nivel a su etiqueta en español', () => {
    expect(usageLevelLabels.sin_uso).toBe('Sin uso')
    expect(usageLevelLabels.bajo).toBe('Bajo')
    expect(usageLevelLabels.moderado).toBe('Moderado')
    expect(usageLevelLabels.alto).toBe('Alto')
  })

  it('asigna un tono semántico a cada nivel', () => {
    expect(usageLevelTone.sin_uso).toBe('destructive')
    expect(usageLevelTone.bajo).toBe('warning')
    expect(usageLevelTone.moderado).toBe('info')
    expect(usageLevelTone.alto).toBe('success')
  })
})

describe('formato de promedio', () => {
  it('muestra máximo un decimal', () => {
    expect(formatUsageAverage(12.5)).toBe('12.5')
    expect(formatUsageAverage(10 / 3)).toBe('3.3')
    expect(formatUsageAverage(0)).toBe('0')
  })
})

describe('filtro por unidad organizacional', () => {
  it('arma opciones con Todas y las unidades del conteo', () => {
    expect(usageUnitOptions(preview)).toEqual([
      { value: '', label: 'Todas' },
      { value: 'unit-1', label: 'Dirección (1)' },
      { value: 'unit-2', label: 'Operaciones (1)' },
    ])
  })

  it('filtra las filas cuando se elige una unidad', () => {
    expect(filteredMatchedRows(preview, '')).toHaveLength(2)
    expect(
      filteredMatchedRows(preview, 'unit-2').map((row) => row.mediaId),
    ).toEqual(['media-2'])
  })
})

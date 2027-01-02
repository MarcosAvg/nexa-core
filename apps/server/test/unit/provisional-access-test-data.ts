import type { ProvisionalEntryDto } from '../../src/provisional-access/entry-read.js'

export function entry(
  overrides: Partial<ProvisionalEntryDto> & { id: string },
): ProvisionalEntryDto {
  const base: ProvisionalEntryDto = {
    id: 'base',
    personId: 'p1',
    personName: 'Ana Pérez',
    firstName: 'Ana',
    lastName: 'Pérez',
    employeeNumber: 'E-1',
    organizationalUnitId: 'u1',
    organizationalUnitName: 'Operaciones',
    buildingId: 'b1',
    buildingName: 'Central',
    floorId: 'f1',
    floorName: 'Piso 1',
    mediaTypeId: null,
    mediaTypeName: null,
    reasonId: 'r1',
    reasonName: 'Olvidado en casa',
    comments: null,
    statusAtRegistration: 'without_media',
    passId: null,
    recordedById: 'op1',
    recordedByName: 'Operador Uno',
    recordedAt: '2026-12-01T15:00:00.000Z',
  }
  return { ...base, ...overrides }
}

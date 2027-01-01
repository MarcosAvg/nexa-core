import { describe, expect, it } from 'vitest'

import type { Personnel } from '../schemas'
import { findPossibleDuplicates, normalizeName } from './duplicates'

function person(id: string, firstName: string, lastName: string): Personnel {
  return {
    id,
    firstName,
    lastName,
    employeeNumber: null,
    email: null,
    phone: null,
    organizationalUnitId: 'unit-1',
    areaTeam: 'Sistemas',
    position: 'Analista',
    buildingId: 'building-1',
    baseFloorId: 'floor-1',
    scheduleStartTime: '08:00',
    scheduleEndTime: '17:00',
    scheduleId: 'schedule-1',
    scheduleName: 'Lunes a viernes',
    scheduleDays: [1, 2, 3, 4, 5],
    administrativeStatus: 'active',
    userId: null,
    accessSituation: 'without_access',
    inProcess: false,
    media: [],
    floorAccess: [],
    specialAccesses: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

describe('posibles duplicados de personal', () => {
  it('normaliza mayúsculas, acentos y espacios', () => {
    expect(normalizeName('  José   María ')).toBe('jose maria')
  })

  it('detecta nombres y apellidos equivalentes', () => {
    const people = [
      person('person-1', 'José', 'Pérez'),
      person('person-2', 'Jose', 'Perez'),
      person('person-3', 'José', 'García'),
    ]
    expect(
      findPossibleDuplicates(people, {
        firstName: 'JOSE',
        lastName: 'perez',
      }).map((item) => item.id),
    ).toEqual(['person-1', 'person-2'])
  })

  it('excluye la persona editada y exige nombre y apellidos', () => {
    const people = [person('person-1', 'Ana', 'López')]
    expect(
      findPossibleDuplicates(people, {
        firstName: 'Ana',
        lastName: 'López',
        excludeId: 'person-1',
      }),
    ).toEqual([])
    expect(
      findPossibleDuplicates(people, { firstName: 'Ana', lastName: '   ' }),
    ).toEqual([])
  })
})

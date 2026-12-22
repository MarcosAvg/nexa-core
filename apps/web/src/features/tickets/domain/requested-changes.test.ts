import { describe, expect, it } from 'vitest'

import type { PersonnelFormValues } from '@/features/personnel'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { getRequestedChanges } from './requested-changes'

const current: PersonnelFormValues = {
  firstName: 'Ana',
  lastName: 'Pérez',
  employeeNumber: 'E-1',
  organizationalUnitId: 'unit-1',
  areaTeam: 'Sistemas',
  position: 'Analista',
  buildingId: 'building-1',
  baseFloorId: 'floor-1',
  scheduleStartTime: '08:00',
  scheduleEndTime: '17:00',
  scheduleDays: [1, 2, 3, 4, 5],
  userId: '',
}

const units: OrganizationalUnit[] = [
  {
    id: 'unit-1',
    parentId: null,
    unitTypeId: 'type-1',
    name: 'Sistemas',
    isActive: true,
  },
  {
    id: 'unit-2',
    parentId: null,
    unitTypeId: 'type-1',
    name: 'Operaciones',
    isActive: true,
  },
]

const node = (
  id: string,
  parentId: string | null,
  semanticKind: string,
  name: string,
): LocationNode => ({
  id,
  parentId,
  nodeTypeId: 'type-1',
  semanticKind,
  name,
  hasAccessControl: true,
  isActive: true,
})

const nodes = [
  node('building-1', null, 'building', 'Central'),
  node('floor-1', 'building-1', 'floor', 'Piso 1'),
  node('floor-2', 'building-1', 'floor', 'Piso 2'),
  node('building-2', null, 'building', 'Norte'),
]

const accounts = [
  { id: 'user-1', fullName: 'Ana Pérez', email: 'ana@example.com' },
]

describe('cambios solicitados en tiquete', () => {
  it('resuelve campos válidos y omite los que ya coinciden', () => {
    const changes = getRequestedChanges({
      requestData: {
        firstName: 'Ana María',
        lastName: 'Pérez',
        employeeNumber: 'E-2',
        position: 'Jefa',
        buildingId: 'building-1',
        baseFloorId: 'floor-2',
        userId: 'user-1',
        scheduleDays: [1, 3],
      },
      current,
      units,
      nodes,
      accounts,
    })
    expect(changes.map((change) => change.key)).toEqual([
      'firstName',
      'employeeNumber',
      'position',
      'location',
      'scheduleDays',
      'userId',
    ])
    expect(changes.find((change) => change.key === 'location')).toMatchObject({
      label: 'Ubicación base',
      requestedLabel: 'Central · Piso 2',
      apply: { buildingId: 'building-1', baseFloorId: 'floor-2' },
    })
  })
})

describe('validación de cambios solicitados', () => {
  it('lee cambios anidados en requestData.changes', () => {
    const changes = getRequestedChanges({
      requestData: { changes: { position: 'Jefa' } },
      current,
      units,
      nodes,
      accounts,
    })
    expect(changes).toMatchObject([
      { key: 'position', label: 'Puesto o función', requestedLabel: 'Jefa' },
    ])
  })

  it('ignora valores inválidos o sin opción disponible', () => {
    const changes = getRequestedChanges({
      requestData: {
        organizationalUnitId: 'unit-missing',
        userId: 'user-missing',
        buildingId: 'building-2',
        baseFloorId: 'floor-1',
        scheduleDays: [0, 8],
        firstName: 123,
      },
      current,
      units,
      nodes,
      accounts,
    })
    expect(changes).toEqual([])
  })
})

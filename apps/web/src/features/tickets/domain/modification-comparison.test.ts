import { describe, expect, it } from 'vitest'

import type { Personnel } from '@/features/personnel'
import type {
  LocationNode,
  OrganizationalUnit,
  Schedule,
} from '@/features/structure'
import {
  modificationComparison,
  proposedPersonnelValues,
} from './modification-comparison'

const person = {
  id: 'person-1',
  firstName: 'Ana',
  lastName: 'Pérez',
  employeeNumber: 'E-1',
  email: 'ana@example.com',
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
  userId: 'user-1',
  accessSituation: 'without_access',
  inProcess: false,
  media: [],
  floorAccess: [],
  specialAccesses: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
} as Personnel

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

const nodes: LocationNode[] = [
  {
    id: 'building-1',
    parentId: null,
    nodeTypeId: 'type-1',
    semanticKind: 'building',
    name: 'Central',
    hasAccessControl: true,
    isActive: true,
  },
  {
    id: 'floor-1',
    parentId: 'building-1',
    nodeTypeId: 'type-1',
    semanticKind: 'floor',
    name: 'Piso 1',
    hasAccessControl: true,
    isActive: true,
  },
  {
    id: 'floor-2',
    parentId: 'building-1',
    nodeTypeId: 'type-1',
    semanticKind: 'floor',
    name: 'Piso 2',
    hasAccessControl: true,
    isActive: true,
  },
]

const schedules: Schedule[] = [
  { id: 'schedule-1', name: 'Lunes a viernes', days: [1, 2, 3, 4, 5] },
  { id: 'schedule-2', name: 'Medio tiempo', days: [1, 3, 5] },
]

const options = {
  units,
  nodes,
  schedules,
  accounts: [
    { id: 'user-1', fullName: 'Ana Pérez', email: 'ana@example.com' },
    { id: 'user-2', fullName: 'Luis Gómez', email: 'luis@example.com' },
  ],
}

const requestData = {
  firstName: 'Ana María',
  organizationalUnitId: 'unit-2',
  buildingId: 'building-1',
  baseFloorId: 'floor-2',
  scheduleId: 'schedule-2',
  userId: null,
}

describe('comparación de modificación de persona', () => {
  it('arma filas actuales y propuestas con etiquetas legibles', () => {
    const rows = modificationComparison(person, requestData, options)
    const byKey = new Map(rows.map((row) => [row.key, row]))
    expect(byKey.get('firstName')).toMatchObject({
      currentLabel: 'Ana',
      proposedLabel: 'Ana María',
      changed: true,
    })
    expect(byKey.get('organizationalUnitId')).toMatchObject({
      currentLabel: 'Sistemas',
      proposedLabel: 'Operaciones',
      changed: true,
    })
    expect(byKey.get('baseFloorId')).toMatchObject({
      currentLabel: 'Piso 1',
      proposedLabel: 'Piso 2',
      changed: true,
    })
    expect(byKey.get('scheduleId')).toMatchObject({
      currentLabel: 'Lunes a viernes',
      proposedLabel: 'Medio tiempo',
      changed: true,
    })
    expect(byKey.get('userId')).toMatchObject({
      currentLabel: 'Ana Pérez',
      proposedLabel: '—',
      changed: true,
    })
    expect(byKey.get('position')).toMatchObject({
      currentLabel: 'Analista',
      proposedLabel: 'Analista',
      changed: false,
    })
  })

  it('propone valores aplicando solo cambios válidos', () => {
    const proposed = proposedPersonnelValues(
      person,
      {
        position: 'Jefa',
        organizationalUnitId: 'unit-missing',
        email: null,
      },
      options,
    )
    expect(proposed.firstName).toBe('Ana')
    expect(proposed.position).toBe('Jefa')
    expect(proposed.organizationalUnitId).toBe('unit-1')
    expect(proposed.email).toBe('')
  })
})

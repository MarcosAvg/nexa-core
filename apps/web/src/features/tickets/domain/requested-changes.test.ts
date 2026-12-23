import { describe, expect, it } from 'vitest'

import type { PersonnelFormValues } from '@/features/personnel'
import type {
  LocationNode,
  OrganizationalUnit,
  Schedule,
} from '@/features/structure'
import { getRequestedChanges } from './requested-changes'

const current: PersonnelFormValues = {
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

const schedules: Schedule[] = [
  { id: 'schedule-1', name: 'Lunes a viernes', days: [1, 2, 3, 4, 5] },
  { id: 'schedule-2', name: 'Medio tiempo', days: [1, 3, 5] },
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
        email: 'ana.maria@example.com',
        position: 'Jefa',
        buildingId: 'building-1',
        baseFloorId: 'floor-2',
        userId: 'user-1',
        scheduleId: 'schedule-2',
      },
      current,
      units,
      nodes,
      accounts,
      schedules,
    })
    expect(changes.map((change) => change.key)).toEqual([
      'firstName',
      'employeeNumber',
      'email',
      'position',
      'location',
      'scheduleId',
      'userId',
    ])
    expect(changes.find((change) => change.key === 'location')).toMatchObject({
      label: 'Ubicación base',
      requestedLabel: 'Central · Piso 2',
      apply: { buildingId: 'building-1', baseFloorId: 'floor-2' },
    })
    expect(changes.find((change) => change.key === 'scheduleId')).toMatchObject(
      {
        label: 'Horario',
        requestedLabel: 'Medio tiempo',
        apply: { scheduleId: 'schedule-2' },
      },
    )
  })

  it('resuelve tiquetes previos que solicitan días laborables', () => {
    const changes = getRequestedChanges({
      requestData: { scheduleDays: [1, 3, 5] },
      current,
      units,
      nodes,
      accounts,
      schedules,
    })
    expect(changes).toMatchObject([
      {
        key: 'scheduleId',
        requestedLabel: 'Medio tiempo',
        apply: { scheduleId: 'schedule-2' },
      },
    ])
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
      schedules,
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
        scheduleId: 'schedule-missing',
        scheduleDays: [0, 8],
        firstName: 123,
      },
      current,
      units,
      nodes,
      accounts,
      schedules,
    })
    expect(changes).toEqual([])
  })
})

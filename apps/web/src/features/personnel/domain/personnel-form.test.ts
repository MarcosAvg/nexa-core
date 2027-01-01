import { describe, expect, it } from 'vitest'

import {
  baseFloorAfterBuildingChange,
  emptyPersonnelFormValues,
  personnelInitialValues,
} from './personnel-form'

describe('valores iniciales de personal', () => {
  it('usa un horario laboral por defecto en altas', () => {
    const values = emptyPersonnelFormValues()
    expect(values.scheduleStartTime).toBe('08:00')
    expect(values.scheduleEndTime).toBe('17:00')
    expect(values.scheduleId).toBe('')
    expect(values.employeeNumber).toBe('')
    expect(values.email).toBe('')
  })

  it('traslada el registro existente al formulario', () => {
    const values = personnelInitialValues({
      id: 'person-1',
      firstName: 'Ana',
      lastName: 'Pérez',
      employeeNumber: null,
      email: 'ana@example.com',
      phone: null,
      organizationalUnitId: 'unit-1',
      areaTeam: 'Seguridad',
      position: 'Guardia',
      buildingId: 'building-1',
      baseFloorId: 'floor-1',
      scheduleStartTime: '09:00',
      scheduleEndTime: '18:00',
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
    })
    expect(values.employeeNumber).toBe('')
    expect(values.email).toBe('ana@example.com')
    expect(values.scheduleId).toBe('schedule-1')
    expect(values.userId).toBe('')
  })

  it('conserva el piso base si el edificio no cambia', () => {
    expect(
      baseFloorAfterBuildingChange('building-1', 'building-1', 'floor-1'),
    ).toBe('floor-1')
  })

  it('limpia el piso base al cambiar o quitar el edificio', () => {
    expect(
      baseFloorAfterBuildingChange('building-1', 'building-2', 'floor-1'),
    ).toBe('')
    expect(baseFloorAfterBuildingChange('building-1', '', 'floor-1')).toBe('')
  })
})

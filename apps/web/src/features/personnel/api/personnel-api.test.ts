import { describe, expect, it } from 'vitest'

import type { PersonnelFormValues } from '../schemas'
import { formValuesToPayload } from './personnel-api'

const values: PersonnelFormValues = {
  firstName: 'Ana',
  lastName: 'Pérez',
  employeeNumber: '',
  email: 'ana@example.com',
  phone: '12345',
  organizationalUnitId: 'unit-1',
  areaTeam: 'Seguridad',
  position: 'Guardia',
  buildingId: 'building-1',
  baseFloorId: 'floor-1',
  scheduleStartTime: '08:00',
  scheduleEndTime: '17:00',
  scheduleId: 'schedule-1',
  userId: '',
}

describe('payload de personal', () => {
  it('omite access cuando no se envía', () => {
    expect(formValuesToPayload(values)).not.toHaveProperty('access')
  })

  it('incluye access cuando se envía', () => {
    const access = {
      floorAccess: [{ mediaTypeId: 'type-1', floorIds: ['floor-1'] }],
      specialAccess: [
        { mediaTypeId: 'type-1', specialAccessIds: ['special-1'] },
      ],
    }
    expect(formValuesToPayload(values, access)).toMatchObject({ access })
  })
})

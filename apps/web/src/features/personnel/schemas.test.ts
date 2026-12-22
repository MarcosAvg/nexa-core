import { describe, expect, it } from 'vitest'

import { personnelFormSchema, personnelSearchSchema } from './schemas'

const base = {
  firstName: 'Ana',
  lastName: 'Pérez',
  employeeNumber: '',
  organizationalUnitId: '7f2f7a8a-3a5d-4b5e-9a1b-1d2e3f4a5b6c',
  areaTeam: 'Seguridad',
  position: 'Guardia',
  buildingNodeId: '7f2f7a8a-3a5d-4b5e-9a1b-1d2e3f4a5b6d',
  baseFloorNodeId: '7f2f7a8a-3a5d-4b5e-9a1b-1d2e3f4a5b6e',
  scheduleStartTime: '08:00',
  scheduleEndTime: '17:00',
  scheduleDays: [1, 2, 3, 4, 5],
  userId: '',
}

describe('esquemas de personal', () => {
  it('valida horario y días seleccionados', () => {
    expect(personnelFormSchema.safeParse(base).success).toBe(true)
    expect(
      personnelFormSchema.safeParse({ ...base, scheduleEndTime: '07:00' })
        .success,
    ).toBe(false)
    expect(
      personnelFormSchema.safeParse({ ...base, scheduleDays: [] }).success,
    ).toBe(false)
  })

  it('normaliza filtros inválidos de búsqueda', () => {
    const parsed = personnelSearchSchema.parse({
      page: 'nope',
      administrativeStatus: 'otro',
      search: '  Ana  ',
    })
    expect(parsed.page).toBe(1)
    expect(parsed.administrativeStatus).toBe('')
    expect(parsed.search).toBe('Ana')
  })
})

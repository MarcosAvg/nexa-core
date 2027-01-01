import { describe, expect, it } from 'vitest'

import { personnelFormSchema, personnelSearchSchema } from './schemas'

const base = {
  firstName: 'Ana',
  lastName: 'Pérez',
  employeeNumber: '',
  email: 'ana@example.com',
  phone: '',
  organizationalUnitId: '7f2f7a8a-3a5d-4b5e-9a1b-1d2e3f4a5b6c',
  areaTeam: 'Seguridad',
  position: 'Guardia',
  buildingId: '7f2f7a8a-3a5d-4b5e-9a1b-1d2e3f4a5b6d',
  baseFloorId: '7f2f7a8a-3a5d-4b5e-9a1b-1d2e3f4a5b6e',
  scheduleStartTime: '08:00',
  scheduleEndTime: '17:00',
  scheduleId: '7f2f7a8a-3a5d-4b5e-9a1b-1d2e3f4a5b6f',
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
      personnelFormSchema.safeParse({ ...base, scheduleId: '' }).success,
    ).toBe(false)
  })

  it('valida el correo electrónico opcional', () => {
    expect(personnelFormSchema.safeParse({ ...base, email: '' }).success).toBe(
      true,
    )
    expect(
      personnelFormSchema.safeParse({ ...base, email: 'no-es-correo' }).success,
    ).toBe(false)
  })

  it('valida el teléfono opcional', () => {
    expect(
      personnelFormSchema.safeParse({ ...base, phone: 'Ext. 123' }).success,
    ).toBe(false)
    expect(
      personnelFormSchema.safeParse({ ...base, phone: '812 020 1182' }).success,
    ).toBe(true)
  })

  it('normaliza filtros inválidos de búsqueda', () => {
    const parsed = personnelSearchSchema.parse({
      page: 'nope',
      administrativeStatus: 'otro',
      search: '  Ana  ',
    })
    expect(parsed.page).toBe(1)
    expect(parsed.administrativeStatus).toEqual([])
    expect(parsed.search).toBe('  Ana  ')
  })

  it('lee filtros múltiples separados por coma', () => {
    const parsed = personnelSearchSchema.parse({
      administrativeStatus: 'active,blocked',
      buildingId: 'building-1, building-2',
      mediaTypeId: 'type-1',
    })
    expect(parsed.administrativeStatus).toEqual(['active', 'blocked'])
    expect(parsed.buildingId).toEqual(['building-1', 'building-2'])
    expect(parsed.mediaTypeId).toEqual(['type-1'])
  })
})

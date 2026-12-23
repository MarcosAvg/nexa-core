import { describe, expect, it } from 'vitest'

import {
  roleFormSchema,
  userCreateFormSchema,
  userEditFormSchema,
  usersSearchSchema,
} from './schemas'

describe('esquemas de autorización', () => {
  it('conserva los espacios en el término de búsqueda', () => {
    expect(usersSearchSchema.parse({ search: 'Ana Pérez' }).search).toBe(
      'Ana Pérez',
    )
  })

  it('exige nombre en el rol y acepta capacidades conocidas', () => {
    expect(
      roleFormSchema.safeParse({ name: '  ', capabilityCodes: [] }).success,
    ).toBe(false)
    const parsed = roleFormSchema.parse({
      name: 'Operador',
      capabilityCodes: ['media.view', 'tickets.create'],
    })
    expect(parsed.capabilityCodes).toContain('tickets.create')
  })

  it('exige contraseña inicial y la permite vacía al editar', () => {
    const base = {
      fullName: 'Persona',
      email: 'persona@example.com',
      roleId: '7f2f7a8a-3a5d-4b5e-9a1b-1d2e3f4a5b6c',
      hasGlobalScope: false,
      isActive: true,
    }
    expect(
      userCreateFormSchema.safeParse({ ...base, password: 'corta' }).success,
    ).toBe(false)
    expect(
      userEditFormSchema.safeParse({ ...base, password: '' }).success,
    ).toBe(true)
    expect(
      userEditFormSchema.safeParse({ ...base, password: 'corta' }).success,
    ).toBe(false)
  })
})

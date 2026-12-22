import { describe, expect, it } from 'vitest'

import { authUserSchema, loginSchema, setupSchema } from './schemas'

describe('esquemas de acceso web', () => {
  it('normaliza el correo en el inicio de sesión', () => {
    const parsed = loginSchema.parse({
      email: '  Persona@Example.COM ',
      password: 'secreta',
    })
    expect(parsed.email).toBe('persona@example.com')
  })

  it('exige confirmación coincidente y contraseña mínima en el alta', () => {
    const mismatch = setupSchema.safeParse({
      email: 'admin@example.com',
      fullName: 'Admin',
      password: 'contraseña-larga',
      confirmPassword: 'otra-contraseña',
    })
    expect(mismatch.success).toBe(false)

    const valid = setupSchema.safeParse({
      email: 'admin@example.com',
      fullName: 'Admin',
      password: 'contraseña-larga',
      confirmPassword: 'contraseña-larga',
    })
    expect(valid.success).toBe(true)
  })

  it('valida la sesión con rol, capacidades y alcance global', () => {
    const parsed = authUserSchema.parse({
      id: 'user-1',
      email: 'admin@example.com',
      fullName: 'Admin',
      roleId: 'role-1',
      roleName: 'Administrador',
      capabilities: ['users.view', 'roles.manage'],
      hasGlobalScope: true,
    })
    expect(parsed.capabilities).toContain('roles.manage')

    const invalid = authUserSchema.safeParse({
      id: 'user-1',
      email: 'admin@example.com',
      fullName: 'Admin',
      roleId: 'role-1',
      roleName: 'Administrador',
      capabilities: ['capability.inventada'],
      hasGlobalScope: true,
    })
    expect(invalid.success).toBe(false)
  })
})

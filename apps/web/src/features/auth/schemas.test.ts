import { describe, expect, it } from 'vitest'

import { loginSchema, setupSchema } from './schemas'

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
})

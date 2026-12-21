import { describe, expect, it } from 'vitest'

import { loginSchema, setupSchema } from '../../src/auth/schemas.js'

describe('esquemas de acceso', () => {
  it('normaliza el correo a minúsculas', () => {
    const parsed = loginSchema.parse({
      email: '  Admin@Example.COM ',
      password: 'secreta',
    })
    expect(parsed.email).toBe('admin@example.com')
  })

  it('rechaza contraseñas menores al mínimo configurado', () => {
    const result = setupSchema(12).safeParse({
      email: 'admin@example.com',
      fullName: 'Admin',
      password: 'corta',
    })
    expect(result.success).toBe(false)
  })

  it('acepta el alta inicial válida', () => {
    const result = setupSchema(12).safeParse({
      email: 'admin@example.com',
      fullName: 'Admin',
      password: 'contraseña-segura',
    })
    expect(result.success).toBe(true)
  })
})

import { describe, expect, it } from 'vitest'

import {
  hashPassword,
  verifyPassword,
  verifyPasswordOrDummy,
} from '../../src/auth/password.js'

describe('contraseñas', () => {
  it('genera un hash Argon2id verificable', async () => {
    const hash = await hashPassword('una-contraseña-larga')
    expect(hash).not.toContain('una-contraseña-larga')
    expect(await verifyPassword(hash, 'una-contraseña-larga')).toBe(true)
    expect(await verifyPassword(hash, 'otra-contraseña')).toBe(false)
  })

  it('falla de forma segura cuando la cuenta no existe', async () => {
    expect(await verifyPasswordOrDummy(null, 'cualquiera')).toBe(false)
  })
})

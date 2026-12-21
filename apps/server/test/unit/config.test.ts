import { describe, expect, it } from 'vitest'

import { parseConfig } from '../../src/config.js'

const base = {
  DATABASE_URL: 'postgres://nexa_app:secret@localhost:5432/nexa',
}

describe('parseConfig', () => {
  it('aplica valores por defecto razonables', () => {
    const config = parseConfig({ ...base })
    expect(config.PORT).toBe(3100)
    expect(config.NODE_ENV).toBe('development')
    expect(config.SESSION_COOKIE_NAME).toBe('nexa_session')
    expect(config.PASSWORD_MIN_LENGTH).toBe(12)
    expect(config.isProduction).toBe(false)
  })

  it('rechaza una URL de base que no sea PostgreSQL', () => {
    expect(() =>
      parseConfig({ DATABASE_URL: 'mysql://user:pass@localhost/db' }),
    ).toThrow(/postgres/)
  })

  it('exige DATABASE_URL', () => {
    expect(() => parseConfig({})).toThrow(/DATABASE_URL/)
  })

  it('marca producción y convierte booleanos', () => {
    const config = parseConfig({
      ...base,
      NODE_ENV: 'production',
      TRUST_PROXY: 'true',
    })
    expect(config.isProduction).toBe(true)
    expect(config.TRUST_PROXY).toBe(true)
  })
})

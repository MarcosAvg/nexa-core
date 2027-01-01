import { describe, expect, it } from 'vitest'

import { buildMailtoUrl, isValidEmail, normalizeEmail } from './mailto'

describe('mailto', () => {
  it('arma el enlace con destinatario, asunto y cuerpo codificados', () => {
    expect(
      buildMailtoUrl({
        to: ' Ana@Example.com ',
        subject: 'Responsiva de Ana Pérez',
        body: 'Hola Ana,\n\nAdjunto tu responsiva.',
      }),
    ).toBe(
      'mailto:ana%40example.com?subject=Responsiva%20de%20Ana%20P%C3%A9rez&body=Hola%20Ana%2C%0D%0A%0D%0AAdjunto%20tu%20responsiva.',
    )
  })

  it('valida y normaliza correos', () => {
    expect(isValidEmail('ana@example.com')).toBe(true)
    expect(isValidEmail('ana@example')).toBe(false)
    expect(isValidEmail('ana example.com')).toBe(false)
    expect(isValidEmail('ana@example.com ')).toBe(true)
    expect(normalizeEmail(' Ana@Example.COM ')).toBe('ana@example.com')
  })
})

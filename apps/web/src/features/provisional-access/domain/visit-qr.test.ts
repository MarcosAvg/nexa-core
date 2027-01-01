import { describe, expect, it } from 'vitest'

import { parseVisitQr } from './visit-qr'

const ACCEPTED_URL =
  'https://mioficina.nl.gob.mx/web/RegistroVisitas/VerificarVisita/171226T213600000071'
const REJECTED_URL =
  'https://mioficina.nl.gob.mx/web/RegistroVisitas/VerificarVisita/151226T200000000241'

describe('parseVisitQr', () => {
  it('extrae el folio de una URL de verificación de Mi Oficina', () => {
    expect(parseVisitQr(ACCEPTED_URL)).toBe('171226T213600000071')
    expect(parseVisitQr(REJECTED_URL)).toBe('151226T200000000241')
    expect(parseVisitQr(`  ${ACCEPTED_URL}  `)).toBe('171226T213600000071')
  })

  it('rechaza URLs de otros dominios, rutas o protocolos', () => {
    expect(
      parseVisitQr(
        'https://example.com/web/RegistroVisitas/VerificarVisita/171226T213600000071',
      ),
    ).toBeNull()
    expect(
      parseVisitQr(
        'https://mioficina.nl.gob.mx/web/OtraRuta/171226T213600000071',
      ),
    ).toBeNull()
    expect(
      parseVisitQr(
        'http://mioficina.nl.gob.mx/web/RegistroVisitas/VerificarVisita/123',
      ),
    ).toBeNull()
    expect(parseVisitQr('no es una url')).toBeNull()
  })

  it('no confunde el QR interno de acceso temporal con el externo', () => {
    expect(
      parseVisitQr(
        `https://nexa.example/acceso-provisional?token=${'A'.repeat(43)}`,
      ),
    ).toBeNull()
  })
})

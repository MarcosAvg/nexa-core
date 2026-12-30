import { describe, expect, it } from 'vitest'

import {
  buildResponsivaFileName,
  contentDispositionHeader,
} from '../../src/documents/filename.js'

describe('nombre de archivo de responsiva', () => {
  it('arma la nomenclatura con tipo, persona, dependencia y folio', () => {
    expect(
      buildResponsivaFileName({
        mediaTypeName: 'Tarjeta RFID',
        lastName: 'Pérez',
        firstName: 'Ana',
        organizationalUnitName: 'Dirección General',
        mediaIdentifier: 'MED-001',
      }),
    ).toBe(
      'Responsiva Tarjeta RFID - Pérez Ana - [Dirección General] - MED-001.pdf',
    )
  })

  it('usa Sin folio y sanea caracteres inválidos', () => {
    expect(
      buildResponsivaFileName({
        mediaTypeName: 'Tipo/A',
        lastName: 'Pérez',
        firstName: 'Ana',
        organizationalUnitName: 'Dir: Gral',
        mediaIdentifier: null,
      }),
    ).toBe('Responsiva Tipo A - Pérez Ana - [Dir Gral] - Sin folio.pdf')
  })

  it('codifica el nombre en Content-Disposition', () => {
    const fileName = 'Responsiva Tarjeta RFID - Pérez Ana - [Dirección] - A.pdf'
    const header = contentDispositionHeader(fileName)
    expect(header).toContain('filename="Responsiva Tarjeta RFID - Perez Ana')
    expect(header).toContain(`filename*=UTF-8''${encodeURIComponent(fileName)}`)
  })
})

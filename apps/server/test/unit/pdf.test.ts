import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'

import {
  resolveResponsivaValues,
  templatePlaceholderKeys,
} from '../../src/documents/context.js'
import { renderResponsivaPdf } from '../../src/documents/pdf.js'

describe('responsiva PDF', () => {
  it('renderiza párrafos con negritas y pagina el texto largo', async () => {
    const long = Array.from(
      { length: 30 },
      () =>
        '**Párrafo** con texto suficiente para ocupar varias líneas de la hoja.',
    ).join('\n\n')
    const bytes = await renderResponsivaPdf({
      title: 'Carta responsiva de prueba',
      placeAndDate: 'Monterrey, a 24 de diciembre de 2026',
      paragraphs: ['Primer párrafo **en negrita**.', long],
      signerName: 'Ana Pérez',
      footer: 'Institución Prueba',
    })
    expect(bytes.subarray(0, 5).toString('ascii')).toBe('%PDF-')
    const loaded = await PDFDocument.load(bytes)
    expect(loaded.getPageCount()).toBeGreaterThan(1)
  })

  it('solo reemplaza placeholders de la plantilla y prioriza los automáticos', () => {
    const content = 'Hola {nombre}, de {dependencia}, recibe {folio}. {otro}'
    expect(templatePlaceholderKeys(content)).toEqual([
      'nombre',
      'dependencia',
      'folio',
      'otro',
    ])
    const values = resolveResponsivaValues(
      content,
      { nombre: 'Ana', dependencia: 'Dirección', folio: 'MED-1' },
      { nombre: 'Falso', otro: 'Manual', ignorado: 'No' },
    )
    expect(values).toEqual({
      nombre: 'Ana',
      dependencia: 'Dirección',
      folio: 'MED-1',
      otro: 'Manual',
    })
  })
})

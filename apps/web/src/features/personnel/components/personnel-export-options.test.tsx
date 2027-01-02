import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { PersonnelExportOptions } from './personnel-export-options'

describe('opciones de medios para exportar personal', () => {
  it('muestra tipos seleccionados y la nota de columnas', () => {
    const markup = renderToStaticMarkup(
      <PersonnelExportOptions
        mediaTypes={[
          { id: 'mt-1', name: 'Tarjeta RFID' },
          { id: 'mt-2', name: 'Credencial' },
        ]}
        selectedIds={['mt-1']}
        disabled={false}
        onToggle={() => {}}
      />,
    )
    expect(markup).toContain('Tipos de medio a incluir')
    expect(markup).toContain('Tarjeta RFID')
    expect(markup).toContain('Credencial')
    expect(markup).toContain('Solo se incluirán las columnas')
    expect(markup.match(/checked=""/g)).toHaveLength(1)
  })
})

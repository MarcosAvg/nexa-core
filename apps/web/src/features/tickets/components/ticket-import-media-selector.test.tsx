import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { TicketImportMediaSelector } from './ticket-import-media-selector'

describe('selector de medios para la plantilla de tiquets', () => {
  it('muestra tipos, selección y nota de columnas', () => {
    const markup = renderToStaticMarkup(
      <TicketImportMediaSelector
        mediaTypes={[
          { id: 'mt-1', name: 'Tarjeta RFID' },
          { id: 'mt-2', name: 'Credencial' },
        ]}
        selectedIds={['mt-1', 'mt-2']}
        isLoading={false}
        error={null}
        disabled={false}
        onToggle={() => {}}
      />,
    )
    expect(markup).toContain('Tipos de medio a incluir')
    expect(markup).toContain('Tarjeta RFID')
    expect(markup).toContain('Credencial')
    expect(markup).toContain('Solo se incluirán las columnas')
    expect(markup.match(/checked=""/g)).toHaveLength(2)
  })

  it('muestra carga y aviso sin medios activos', () => {
    expect(
      renderToStaticMarkup(
        <TicketImportMediaSelector
          mediaTypes={[]}
          selectedIds={[]}
          isLoading
          error={null}
          disabled={false}
          onToggle={() => {}}
        />,
      ),
    ).toContain('Cargando tipos de medio')
    expect(
      renderToStaticMarkup(
        <TicketImportMediaSelector
          mediaTypes={[]}
          selectedIds={[]}
          isLoading={false}
          error={null}
          disabled={false}
          onToggle={() => {}}
        />,
      ),
    ).toContain('sin columnas de acceso')
  })
})

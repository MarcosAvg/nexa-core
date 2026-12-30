import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { TicketResolutionSummary } from './ticket-resolution-summary'

describe('TicketResolutionSummary', () => {
  it('marca los tipos de medio que quedaron sin medio asignado', () => {
    const markup = renderToStaticMarkup(
      <TicketResolutionSummary
        entries={[]}
        access={undefined}
        loading={false}
        unassignedMediaTypes={['type-1']}
        mediaTypes={[{ id: 'type-1', name: 'RFID', color: 'blue' }]}
      />,
    )
    expect(markup).toContain('Pisos sin medio de acceso asignado')
    expect(markup).toContain('RFID')
    expect(markup).toContain('--media-color:var(--media-blue)')
    expect(markup).toContain('quedaron sin medio asignado')
  })

  it('no renderiza la tarjeta si no hay resolución que mostrar', () => {
    const markup = renderToStaticMarkup(
      <TicketResolutionSummary
        entries={[]}
        access={undefined}
        loading={false}
        unassignedMediaTypes={[]}
      />,
    )
    expect(markup).toBe('')
  })
})

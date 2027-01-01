import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { CapabilityChecklist } from './capability-checklist'

describe('CapabilityChecklist', () => {
  it('muestra nombres y descripciones en español sin códigos técnicos', () => {
    const markup = renderToStaticMarkup(
      <CapabilityChecklist
        capabilities={[
          { code: 'media.manage', description: 'Manage access media' },
          { code: 'tickets.create', description: 'Create tickets' },
        ]}
        selected={[]}
        onChange={() => {}}
      />,
    )
    const text = markup.replace(/<[^>]*>/g, ' ')
    expect(text).toContain('Gestionar medios')
    expect(text).toContain('Solicitar altas, cambios, bajas y reportes.')
    expect(text).not.toContain('media.manage')
    expect(text).not.toContain('Manage access media')
  })
})

import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import { TicketsHeader } from './tickets-page'

it('muestra el botón de importar solo con permiso', () => {
  const allowed = renderToStaticMarkup(
    <TicketsHeader canImport onImport={() => {}} />,
  )
  expect(allowed).toContain('Importar tiquets')
  const denied = renderToStaticMarkup(
    <TicketsHeader canImport={false} onImport={() => {}} />,
  )
  expect(denied).not.toContain('Importar tiquets')
})

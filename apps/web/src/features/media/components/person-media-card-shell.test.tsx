import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { PersonMediaCardShell } from './person-media-card-shell'

function textOf(markup: string) {
  return markup.replace(/<[^>]*>/g, ' ')
}

function renderShell(input: { canAssign: boolean; canRequest: boolean }) {
  return renderToStaticMarkup(
    <PersonMediaCardShell
      embedded
      count={0}
      canAssign={input.canAssign}
      onAssign={() => {}}
      canRequest={input.canRequest}
      onRequest={() => {}}
    >
      <p>Sin medios</p>
    </PersonMediaCardShell>,
  )
}

describe('PersonMediaCardShell', () => {
  it('muestra el botón de asignar medio con texto', () => {
    const markup = renderShell({ canAssign: true, canRequest: false })
    expect(textOf(markup)).toContain('Asignar medio')
  })

  it('muestra el botón de solicitar medio con texto', () => {
    const markup = renderShell({ canAssign: false, canRequest: true })
    expect(textOf(markup)).toContain('Solicitar medio')
  })
})

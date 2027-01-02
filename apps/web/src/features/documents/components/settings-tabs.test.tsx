import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SettingsTabs } from './settings-tabs'

describe('SettingsTabs', () => {
  it('muestra las tres secciones de ajustes con la activa seleccionada', () => {
    const markup = renderToStaticMarkup(
      <SettingsTabs tab="usage" onChange={() => {}} />,
    )
    expect(markup).toContain('Instancia')
    expect(markup).toContain('Correo de pase')
    expect(markup).toContain('Correo de responsiva')
    expect(markup).toContain('Conteo de uso')
    expect(markup).toContain('aria-selected="true"')
    expect(markup.match(/role="tab"/g)).toHaveLength(4)
  })
})

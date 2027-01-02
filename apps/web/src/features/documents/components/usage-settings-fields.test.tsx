import type { UseFormRegister } from 'react-hook-form'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { UsageSettingsFields } from './usage-settings-fields'

type Values = {
  usageMediaTypeId: string
  usageThreshold: number
}

describe('campos de configuración de uso', () => {
  it('muestra tipo de medio, umbral, opción sin configurar y tipos activos', () => {
    const register = (() => ({})) as unknown as UseFormRegister<Values>
    const markup = renderToStaticMarkup(
      <UsageSettingsFields
        register={register}
        errors={{}}
        disabled={false}
        mediaTypes={[
          { id: 'mt-1', name: 'Tarjeta RFID' },
          { id: 'mt-2', name: 'Credencial' },
        ]}
      />,
    )
    expect(markup).toContain('Tipo de medio para conteo')
    expect(markup).toContain('Umbral de bajo uso')
    expect(markup).toContain('Sin configurar')
    expect(markup).toContain('Tarjeta RFID')
    expect(markup).toContain('Credencial')
  })
})

import type { UseFormRegister } from 'react-hook-form'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import {
  buildUsageMediaTypeOptions,
  UsageSettingsFields,
} from './usage-settings-fields'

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

describe('opciones de tipo de medio para conteo', () => {
  const types = [
    { id: 'mt-1', name: 'Tarjeta RFID', isActive: true },
    { id: 'mt-2', name: 'Credencial', isActive: false },
  ]

  it('conserva el tipo configurado inactivo con etiqueta de inactivo', () => {
    const options = buildUsageMediaTypeOptions(types, 'mt-2')
    expect(options).toEqual([
      { id: 'mt-1', name: 'Tarjeta RFID' },
      { id: 'mt-2', name: 'Credencial (inactivo)' },
    ])
    const register = (() => ({})) as unknown as UseFormRegister<Values>
    const markup = renderToStaticMarkup(
      <UsageSettingsFields
        register={register}
        errors={{}}
        disabled={false}
        mediaTypes={options}
      />,
    )
    expect(markup).toContain('Credencial (inactivo)')
    expect(markup).toContain('value="mt-2"')
  })

  it('agrega una opción de respaldo si el catálogo no está disponible', () => {
    expect(buildUsageMediaTypeOptions([], 'mt-9')).toEqual([
      { id: 'mt-9', name: 'Tipo configurado (no disponible)' },
    ])
  })

  it('no duplica el tipo activo configurado ni agrega opciones sin configurar', () => {
    expect(buildUsageMediaTypeOptions(types, 'mt-1')).toEqual([
      { id: 'mt-1', name: 'Tarjeta RFID' },
    ])
    expect(buildUsageMediaTypeOptions(types, null)).toEqual([
      { id: 'mt-1', name: 'Tarjeta RFID' },
    ])
  })
})

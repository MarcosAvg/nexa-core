import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ButtonGrid } from './button-grid'
import { FormActions } from './form-actions'
import { FormSection } from './form-section'

describe('kit de formularios', () => {
  it('renderiza ButtonGrid con columnas móviles y fila en escritorio', () => {
    const markup = renderToStaticMarkup(
      <ButtonGrid columns={2}>
        <button type="button">Cancelar</button>
        <button type="button">Guardar</button>
      </ButtonGrid>,
    )
    expect(markup).toContain('grid-cols-2')
    expect(markup).toContain('lg:flex')
  })

  it('renderiza FormSection con título y descripción', () => {
    const markup = renderToStaticMarkup(
      <FormSection title="Datos" description="Información base">
        <p>Contenido</p>
      </FormSection>,
    )
    expect(markup).toContain('Datos')
    expect(markup).toContain('Información base')
    expect(markup).toContain('<section')
  })

  it('deja la barra de acciones fija y táctil', () => {
    const markup = renderToStaticMarkup(
      <FormActions error={null} isPending={false} onCancel={() => undefined} />,
    )
    expect(markup).toContain('sticky bottom-0')
    expect(markup).toContain('min-h-11')
    expect(markup).toContain('Cancelar')
    expect(markup).toContain('Guardar')
  })

  it('usa campos de al menos 44 px en móvil', () => {
    expect(renderToStaticMarkup(<Input id="a" />)).toContain('min-h-11')
    expect(renderToStaticMarkup(<Select id="b" />)).toContain('min-h-11')
    expect(renderToStaticMarkup(<Textarea id="c" />)).toContain('min-h-')
  })
})

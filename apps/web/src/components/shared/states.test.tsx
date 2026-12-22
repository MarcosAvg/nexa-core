import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { EmptyState } from './empty-state'
import { ErrorAlert } from './error-alert'
import { LoadingList } from './loading-list'
import { PageHeader } from './page-header'

describe('estados compartidos', () => {
  it('renderiza LoadingList accesible con filas de esqueleto', () => {
    const markup = renderToStaticMarkup(<LoadingList rows={2} />)
    expect(markup).toContain('aria-busy="true"')
    expect(markup).toContain('Cargando')
    expect(markup.match(/data-slot="skeleton"/g)).toHaveLength(2)
  })

  it('renderiza EmptyState con título, descripción y acción', () => {
    const markup = renderToStaticMarkup(
      <EmptyState
        title="Sin resultados"
        description="Ajusta los filtros"
        action={<button type="button">Limpiar</button>}
      />,
    )
    expect(markup).toContain('Sin resultados')
    expect(markup).toContain('Ajusta los filtros')
    expect(markup).toContain('Limpiar')
  })

  it('muestra la acción del ErrorAlert', () => {
    const markup = renderToStaticMarkup(
      <ErrorAlert
        error={null}
        fallback="Fallo de red"
        action={<button type="button">Reintentar</button>}
      />,
    )
    expect(markup).toContain('Fallo de red')
    expect(markup).toContain('Reintentar')
  })

  it('hace responsive el encabezado de página', () => {
    const markup = renderToStaticMarkup(
      <PageHeader
        title="Personal"
        description="Inventario"
        actions={<button type="button">Nueva persona</button>}
      />,
    )
    expect(markup).toContain('text-xl')
    expect(markup).toContain('lg:text-2xl')
    expect(markup).toContain('Nueva persona')
  })
})

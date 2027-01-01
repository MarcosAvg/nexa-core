import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { ReplacementRequestFields } from './media-replacement-parts'

describe('ReplacementRequestFields', () => {
  it('muestra motivo y observaciones sin decisiones de inventario', () => {
    const markup = renderToStaticMarkup(
      <ReplacementRequestFields
        reason=""
        onReasonChange={() => {}}
        description=""
        onDescriptionChange={() => {}}
      />,
    )
    expect(markup).toContain('Motivo de la reposición')
    expect(markup).toContain('Observaciones')
    expect(markup).not.toContain('Medio de reemplazo')
    expect(markup).not.toContain('Estado del medio anterior')
  })
})

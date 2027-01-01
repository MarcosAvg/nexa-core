import type { UseFormRegister } from 'react-hook-form'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { EmailTemplatesFields } from './email-templates-fields'

type Values = {
  qrEmailSubject: string
  qrEmailBody: string
  responsivaEmailSubject: string
  responsivaEmailBody: string
}

describe('campos de plantillas de correo', () => {
  it('muestra asuntos, cuerpos y marcadores de ayuda', () => {
    const register = (() => ({})) as unknown as UseFormRegister<Values>
    const markup = renderToStaticMarkup(
      <EmailTemplatesFields register={register} errors={{}} disabled={false} />,
    )
    expect(markup).toContain('Asunto del pase')
    expect(markup).toContain('Cuerpo del pase')
    expect(markup).toContain('Asunto de responsiva')
    expect(markup).toContain('Cuerpo de responsiva')
    expect(markup).toContain('{enlace}')
    expect(markup).toContain('{folio}')
  })
})

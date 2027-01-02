import type { UseFormRegister } from 'react-hook-form'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import {
  QR_EMAIL_PLACEHOLDERS,
  RESPONSIVA_EMAIL_PLACEHOLDERS,
} from '@/lib/email-templates'
import {
  EmailTemplateFields,
  type EmailTemplateFormValues,
} from './email-template-fields'

const register =
  (() => ({})) as unknown as UseFormRegister<EmailTemplateFormValues>

describe('campos de plantilla de correo', () => {
  it('muestra asunto, cuerpo y marcadores de pase', () => {
    const markup = renderToStaticMarkup(
      <EmailTemplateFields
        idPrefix="settings-qr"
        subjectLabel="Asunto del pase"
        bodyLabel="Cuerpo del pase"
        placeholders={QR_EMAIL_PLACEHOLDERS}
        register={register}
        errors={{}}
        disabled={false}
      />,
    )
    expect(markup).toContain('Asunto del pase')
    expect(markup).toContain('Cuerpo del pase')
    expect(markup).toContain('{enlace}')
    expect(markup).not.toContain('{folio}')
  })

  it('muestra asunto, cuerpo y marcadores de responsiva', () => {
    const markup = renderToStaticMarkup(
      <EmailTemplateFields
        idPrefix="settings-responsiva"
        subjectLabel="Asunto de responsiva"
        bodyLabel="Cuerpo de responsiva"
        placeholders={RESPONSIVA_EMAIL_PLACEHOLDERS}
        register={register}
        errors={{}}
        disabled={false}
      />,
    )
    expect(markup).toContain('Asunto de responsiva')
    expect(markup).toContain('Cuerpo de responsiva')
    expect(markup).toContain('{folio}')
    expect(markup).not.toContain('{enlace}')
  })
})

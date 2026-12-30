import type { UseFormRegister } from 'react-hook-form'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { PersonnelFormValues } from '../schemas'
import { PersonnelAccountSection } from './personnel-fields'

describe('PersonnelAccountSection', () => {
  it('se muestra colapsada por defecto', () => {
    const register =
      (() => ({})) as unknown as UseFormRegister<PersonnelFormValues>
    const markup = renderToStaticMarkup(
      <PersonnelAccountSection register={register} accounts={[]} />,
    )
    expect(markup).toContain('<details')
    expect(markup).not.toContain('open=""')
    expect(markup).toContain('Cuenta vinculada')
  })
})

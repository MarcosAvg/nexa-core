import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { LookupPerson } from '../schemas'
import { ExternalPersonFields } from './external-person-fields'
import { PersonSuggestions } from './person-suggestions'

const person: LookupPerson = {
  id: 'p1',
  fullName: 'Ana Pérez',
  firstName: 'Ana',
  lastName: 'Pérez',
  employeeNumber: 'EMP-1',
  organizationalUnitId: 'u1',
  organizationalUnitName: 'Unidad 1',
  buildingId: 'b1',
  baseFloorId: 'f1',
}

describe('PersonSuggestions', () => {
  it('muestra las coincidencias para vincular', () => {
    const html = renderToStaticMarkup(
      <PersonSuggestions
        people={[person]}
        enabled
        isFetching={false}
        onSelect={() => undefined}
      />,
    )
    expect(html).toContain('Posibles coincidencias')
    expect(html).toContain('Ana Pérez')
    expect(html).toContain('EMP-1')
  })

  it('avisa registro externo cuando no hay coincidencias', () => {
    const html = renderToStaticMarkup(
      <PersonSuggestions
        people={[]}
        enabled
        isFetching={false}
        onSelect={() => undefined}
      />,
    )
    expect(html).toContain('se registrará como persona externa')
  })

  it('oculta sugerencias cuando ya está vinculada', () => {
    expect(
      renderToStaticMarkup(
        <PersonSuggestions
          people={[person]}
          enabled={false}
          isFetching={false}
          onSelect={() => undefined}
        />,
      ),
    ).toBe('')
  })
})

describe('ExternalPersonFields', () => {
  it('deshabilita los campos cuando la persona está vinculada', () => {
    const html = renderToStaticMarkup(
      <ExternalPersonFields
        external={{
          firstName: 'Ana',
          lastName: 'Pérez',
          employeeNumber: 'EMP-1',
          organizationalUnitId: 'u1',
        }}
        units={[{ id: 'u1', name: 'Unidad 1' }]}
        onChange={() => undefined}
        disabled
      />,
    )
    expect(html.match(/disabled=""/g)?.length).toBe(4)
    expect(html).toContain('Unidad 1')
  })
})

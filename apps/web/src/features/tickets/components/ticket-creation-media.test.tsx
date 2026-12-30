import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { CreationMediaSection } from './ticket-creation-media'

const requirement = {
  id: 'type-1',
  name: 'RFID',
  color: 'blue',
  isActive: true,
  requiresProgramming: false,
  requiresResponsiva: true,
  requiresIdentifier: true,
}

describe('CreationMediaSection', () => {
  it('no muestra la sección si no hay tipos requeridos', () => {
    const markup = renderToStaticMarkup(
      <CreationMediaSection
        ticketId="ticket-1"
        requirements={[]}
        personName="Ana Pérez"
        canManageMedia
        onAssignmentChange={() => {}}
        onRemoveFloors={() => {}}
      />,
    )
    expect(markup).toBe('')
  })

  it('explica cuando no hay permiso para asignar medios', () => {
    const markup = renderToStaticMarkup(
      <CreationMediaSection
        ticketId="ticket-1"
        requirements={[requirement]}
        personName="Ana Pérez"
        canManageMedia={false}
        onAssignmentChange={() => {}}
        onRemoveFloors={() => {}}
      />,
    )
    expect(markup).toContain('Medios de acceso')
    expect(markup).toContain('No tienes permiso para asignar medios')
  })
})

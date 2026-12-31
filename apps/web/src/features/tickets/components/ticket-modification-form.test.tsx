import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { ModificationResolveForm } from './ticket-modification-form'

const requirement = {
  id: 'type-1',
  name: 'RFID',
  color: 'blue',
  isActive: true,
  requiresProgramming: false,
  requiresResponsiva: true,
  requiresIdentifier: true,
}

function renderForm() {
  return renderToStaticMarkup(
    <ModificationResolveForm
      ticketId="ticket-1"
      requirements={[requirement]}
      personName="Ana Pérez"
      canManageMedia={false}
      onAssignmentChange={() => {}}
      note=""
      onNoteChange={() => {}}
      error={null}
      pending={false}
      onClose={() => {}}
    />,
  )
}

describe('ModificationResolveForm', () => {
  it('muestra solo medios y resolución sin formulario editable', () => {
    const markup = renderForm()
    expect(markup).toContain('Medios de acceso')
    expect(markup).toContain('Resolución')
    expect(markup).not.toContain('firstName')
    expect(markup).not.toContain('Apellidos')
    expect(markup).not.toContain('Accesos autorizados')
  })
})

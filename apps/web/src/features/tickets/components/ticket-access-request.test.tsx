import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { AuthContext } from '@/features/auth/hooks/auth-context'
import { DetailPanelProvider } from '@/lib/detail-panel'
import type { PersonAccessOptions } from '@/features/personnel'
import { TicketAccessRequestSummary } from './ticket-access-request'

const options: PersonAccessOptions = {
  buildings: [
    {
      id: 'central',
      name: 'Central',
      floors: [{ id: 'c1', buildingId: 'central', name: 'Piso 1' }],
      specialAccesses: [
        { id: 'sp1', buildingId: 'central', name: 'Estacionamiento' },
      ],
    },
  ],
  mediaTypes: [
    {
      id: 'rfid',
      name: 'RFID',
      color: 'blue',
      buildingIds: ['central'],
      floorIds: ['c1'],
      specialAccessIds: ['sp1'],
    },
  ],
}

const access = {
  floorAccess: [{ mediaTypeId: 'rfid', floorIds: ['c1'] }],
  specialAccess: [{ mediaTypeId: 'rfid', specialAccessIds: ['sp1'] }],
}

const auth = {
  status: 'signed-in' as const,
  user: null,
  can: () => false,
  signIn: async () => {},
  completeSetup: async () => {},
  signOut: async () => {},
}

function render(node: ReactNode) {
  return renderToStaticMarkup(
    <AuthContext.Provider value={auth}>
      <DetailPanelProvider
        value={{ openPerson: () => {}, openMedia: () => {}, close: () => {} }}
      >
        {node}
      </DetailPanelProvider>
    </AuthContext.Provider>,
  )
}

describe('TicketAccessRequestSummary', () => {
  it('agrupa por edificio con tipos de medio coloreados y chips de pisos', () => {
    const markup = render(
      <TicketAccessRequestSummary access={access} options={options} />,
    )
    expect(markup).toContain('Accesos solicitados')
    expect(markup).toContain('Central')
    expect(markup).toContain('RFID')
    expect(markup).toContain('--media-color:var(--media-blue)')
    expect(markup).toContain('Piso 1')
    expect(markup).toContain('Estacionamiento')
    expect(markup).toContain('Estacionamiento')
    expect(markup).not.toContain('Pisos por tipo de medio')
  })

  it('usa el resumen de texto como respaldo sin opciones', () => {
    const markup = render(
      <TicketAccessRequestSummary access={access} options={undefined} />,
    )
    expect(markup).toContain('Pisos por tipo de medio')
    expect(markup).toContain('Accesos especiales por tipo de medio')
  })
})

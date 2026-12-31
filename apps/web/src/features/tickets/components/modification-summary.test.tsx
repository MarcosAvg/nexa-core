import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { AuthContext } from '@/features/auth/hooks/auth-context'
import { DetailPanelProvider } from '@/lib/detail-panel'
import type { TicketDetail } from '../schemas'
import { TicketAccessSummary } from './ticket-access-summary'
import { TicketChangesSummary } from './ticket-changes-summary'

const ticket = {
  id: 'ticket-1',
  type: 'modification',
  status: 'open',
  requesterId: 'user-1',
  requesterName: 'Sofía Ramírez',
  targetName: 'Ana Pérez',
  targetPersonId: 'person-1',
  targetMediaId: null,
  description: null,
  requestData: {
    firstName: 'Ana',
    position: 'Jefa',
    access: {
      floorAccess: [{ mediaTypeId: 'type-1', floorIds: ['floor-1'] }],
      specialAccess: [
        { mediaTypeId: 'type-1', specialAccessIds: ['special-1'] },
      ],
    },
  },
  resolutionData: {},
  attendingById: null,
  attendingByName: null,
  resolutionOutcome: null,
  pauseReason: null,
  rejectionReason: null,
  createdAt: '2026-12-30T10:00:00.000Z',
  updatedAt: '2026-12-30T10:00:00.000Z',
  comments: [],
  timeline: [],
  warnings: [],
  attendingOwnerEligible: true,
} satisfies TicketDetail

const labels = {
  access: {
    buildings: [
      {
        id: 'building-1',
        name: 'Central',
        floors: [{ id: 'floor-1', buildingId: 'building-1', name: 'Piso 1' }],
        specialAccesses: [
          {
            id: 'special-1',
            buildingId: 'building-1',
            name: 'Estacionamiento',
          },
        ],
      },
    ],
    mediaTypes: [
      {
        id: 'type-1',
        name: 'RFID',
        color: 'blue',
        buildingIds: ['building-1'],
        floorIds: ['floor-1'],
        specialAccessIds: ['special-1'],
      },
    ],
  },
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

describe('resumen de modificación combinada sin persona', () => {
  it('muestra solo datos base en datos solicitados', () => {
    const markup = render(
      <TicketChangesSummary
        ticket={ticket}
        person={null}
        labels={labels}
        loading={false}
      />,
    )
    expect(markup).toContain('Nombres')
    expect(markup).not.toContain('Accesos especiales')
  })

  it('muestra solo accesos en accesos solicitados', () => {
    const markup = render(
      <TicketAccessSummary
        ticket={ticket}
        person={null}
        options={undefined}
        loading={false}
      />,
    )
    expect(markup).toContain('Accesos especiales')
    expect(markup).not.toContain('Nombres')
  })
})

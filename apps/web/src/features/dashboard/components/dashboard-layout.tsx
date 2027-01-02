import type { Capability } from '@/features/auth'
import { useAuth } from '@/features/auth'
import type { DashboardProfile } from '../domain/profiles'
import { MediaCoverageCard } from './media-coverage-card'
import { MediaStockCard } from './media-stock-card'
import { MyTicketsCard } from './my-tickets-card'
import { PersonnelGrowthCard } from './personnel-growth-card'
import { PersonnelLocationCard } from './personnel-location-card'
import { PersonnelOverviewCard } from './personnel-overview-card'
import { ProvisionalAccessCard } from './provisional-access-card'
import { TicketBreakdownCard } from './ticket-breakdown-card'
import { TicketOverviewCard } from './ticket-overview-card'
import { UnitsByBuildingCard } from './units-by-building-card'

type CardKey =
  | 'myTickets'
  | 'ticketOverview'
  | 'ticketBreakdown'
  | 'personnelOverview'
  | 'personnelLocation'
  | 'mediaStock'
  | 'mediaCoverage'
  | 'unitsByBuilding'
  | 'personnelGrowth'
  | 'provisionalSummary'

const CARD_META: Record<CardKey, { capability: Capability; span: string }> = {
  myTickets: {
    capability: 'tickets.view',
    span: 'md:col-span-2 xl:col-span-12',
  },
  ticketOverview: { capability: 'tickets.view', span: 'xl:col-span-5' },
  ticketBreakdown: {
    capability: 'tickets.view',
    span: 'md:col-span-2 xl:col-span-12',
  },
  personnelOverview: { capability: 'personnel.view', span: 'xl:col-span-7' },
  personnelLocation: { capability: 'personnel.view', span: 'xl:col-span-5' },
  mediaStock: { capability: 'media.view', span: 'xl:col-span-7' },
  mediaCoverage: { capability: 'media.view', span: 'xl:col-span-5' },
  unitsByBuilding: { capability: 'personnel.view', span: 'xl:col-span-7' },
  personnelGrowth: {
    capability: 'personnel.view',
    span: 'md:col-span-2 xl:col-span-12',
  },
  provisionalSummary: {
    capability: 'provisional_access.view',
    span: 'md:col-span-2 xl:col-span-12',
  },
}

const LAYOUTS: Record<DashboardProfile, CardKey[]> = {
  requester: [
    'myTickets',
    'personnelOverview',
    'personnelLocation',
    'mediaCoverage',
    'unitsByBuilding',
    'ticketBreakdown',
    'personnelGrowth',
  ],
  tickets_attendant: [
    'personnelOverview',
    'ticketOverview',
    'personnelLocation',
    'mediaStock',
    'mediaCoverage',
    'unitsByBuilding',
    'ticketBreakdown',
    'personnelGrowth',
    'myTickets',
  ],
  personnel_media: [
    'personnelOverview',
    'ticketOverview',
    'personnelLocation',
    'mediaStock',
    'mediaCoverage',
    'unitsByBuilding',
    'ticketBreakdown',
    'personnelGrowth',
  ],
  provisional: [
    'provisionalSummary',
    'personnelOverview',
    'ticketOverview',
    'personnelLocation',
    'mediaStock',
    'mediaCoverage',
    'unitsByBuilding',
    'ticketBreakdown',
    'personnelGrowth',
  ],
  overview: [
    'personnelOverview',
    'ticketOverview',
    'personnelLocation',
    'mediaStock',
    'mediaCoverage',
    'unitsByBuilding',
    'ticketBreakdown',
    'personnelGrowth',
  ],
}

function Card({ card }: { card: CardKey }) {
  if (card === 'myTickets') return <MyTicketsCard />
  if (card === 'ticketOverview') return <TicketOverviewCard />
  if (card === 'ticketBreakdown') return <TicketBreakdownCard />
  if (card === 'personnelOverview') return <PersonnelOverviewCard />
  if (card === 'personnelLocation') return <PersonnelLocationCard />
  if (card === 'mediaStock') return <MediaStockCard />
  if (card === 'mediaCoverage') return <MediaCoverageCard />
  if (card === 'unitsByBuilding') return <UnitsByBuildingCard />
  if (card === 'provisionalSummary') return <ProvisionalAccessCard />
  return <PersonnelGrowthCard />
}

export function DashboardLayout({ profile }: { profile: DashboardProfile }) {
  const { can } = useAuth()
  const cards = LAYOUTS[profile].filter((card) =>
    can(CARD_META[card].capability),
  )
  return (
    <div className="grid gap-4 [&>*]:min-w-0 md:grid-cols-2 xl:grid-cols-12">
      {cards.map((card) => (
        <div key={card} className={`[&>*]:h-full ${CARD_META[card].span}`}>
          <Card card={card} />
        </div>
      ))}
    </div>
  )
}

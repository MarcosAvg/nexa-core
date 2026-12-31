import { PageHeader } from '@/components/shared/page-header'
import { useAuth } from '@/features/auth'
import { DashboardKpis } from './dashboard-kpis'
import { MediaCoverageCard } from './media-coverage-card'
import { MediaStockCard } from './media-stock-card'
import { PersonnelLocationCard } from './personnel-location-card'
import { PersonnelOverviewCard } from './personnel-overview-card'
import { TicketBreakdownCard } from './ticket-breakdown-card'
import { TicketOverviewCard } from './ticket-overview-card'
import { UnitsByBuildingCard } from './units-by-building-card'

export function DashboardPage() {
  const { user } = useAuth()
  return (
    <>
      <PageHeader
        title={`Hola, ${user?.fullName ?? ''}`}
        description="Resumen de personal, medios y tiquets de tu instancia."
      />
      <DashboardKpis />
      <div className="grid gap-4 lg:grid-cols-2">
        <PersonnelOverviewCard />
        <PersonnelLocationCard />
        <MediaStockCard />
        <MediaCoverageCard />
        <TicketOverviewCard />
        <UnitsByBuildingCard />
        <div className="lg:col-span-2">
          <TicketBreakdownCard />
        </div>
      </div>
    </>
  )
}

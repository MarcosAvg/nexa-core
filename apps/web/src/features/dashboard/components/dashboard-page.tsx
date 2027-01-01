import { PageHeader } from '@/components/shared/page-header'
import { useAuth } from '@/features/auth'
import { DashboardKpis } from './dashboard-kpis'
import { MediaCoverageCard } from './media-coverage-card'
import { MediaStockCard } from './media-stock-card'
import { PersonnelGrowthCard } from './personnel-growth-card'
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
      <div className="grid gap-4 [&>*]:min-w-0 md:grid-cols-2 xl:grid-cols-12">
        <div className="[&>*]:h-full xl:col-span-7">
          <PersonnelOverviewCard />
        </div>
        <div className="[&>*]:h-full xl:col-span-5">
          <TicketOverviewCard />
        </div>
        <div className="[&>*]:h-full xl:col-span-5">
          <PersonnelLocationCard />
        </div>
        <div className="[&>*]:h-full xl:col-span-7">
          <MediaStockCard />
        </div>
        <div className="[&>*]:h-full xl:col-span-5">
          <MediaCoverageCard />
        </div>
        <div className="[&>*]:h-full xl:col-span-7">
          <UnitsByBuildingCard />
        </div>
        <div className="md:col-span-2 xl:col-span-12">
          <TicketBreakdownCard />
        </div>
        <div className="md:col-span-2 xl:col-span-12">
          <PersonnelGrowthCard />
        </div>
      </div>
    </>
  )
}

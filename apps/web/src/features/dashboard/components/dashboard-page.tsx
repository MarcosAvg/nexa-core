import { PageHeader } from '@/components/shared/page-header'
import { useAuth } from '@/features/auth'
import { DashboardFiltersProvider } from '../hooks/dashboard-filters-context'
import type { DashboardSearch } from '../schemas'
import { DashboardFilterBar } from './dashboard-filter-bar'
import { DashboardKpis } from './dashboard-kpis'
import { MediaCoverageCard } from './media-coverage-card'
import { MediaStockCard } from './media-stock-card'
import { PersonnelLocationCard } from './personnel-location-card'
import { PersonnelOverviewCard } from './personnel-overview-card'
import { TicketBreakdownCard } from './ticket-breakdown-card'
import { TicketOverviewCard } from './ticket-overview-card'
import { UnitsByBuildingCard } from './units-by-building-card'

export function DashboardPage({
  filters,
  onFiltersChange,
}: {
  filters: DashboardSearch
  onFiltersChange: (patch: Partial<DashboardSearch>) => void
}) {
  const { user } = useAuth()
  return (
    <DashboardFiltersProvider filters={filters} onChange={onFiltersChange}>
      <PageHeader
        title={`Hola, ${user?.fullName ?? ''}`}
        description="Resumen de personal, medios y tiquets de tu instancia."
      />
      <DashboardFilterBar />
      <DashboardKpis />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-12">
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
      </div>
    </DashboardFiltersProvider>
  )
}

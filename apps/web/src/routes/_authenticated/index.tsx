import { createFileRoute } from '@tanstack/react-router'

import { DashboardPage, dashboardSearchSchema } from '@/features/dashboard'

export const Route = createFileRoute('/_authenticated/')({
  validateSearch: (search) => dashboardSearchSchema.parse(search),
  component: DashboardRoute,
})

function DashboardRoute() {
  const filters = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <DashboardPage
      filters={filters}
      onFiltersChange={(patch) => {
        void navigate({
          search: (prev) => ({ ...prev, ...patch }),
          replace: true,
        })
      }}
    />
  )
}

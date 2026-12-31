import { Link } from '@tanstack/react-router'

import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/features/auth'
import { personnelSearchSchema } from '@/features/personnel'
import { ticketSearchSchema } from '@/features/tickets'
import {
  usePersonnelDashboard,
  useTicketDashboard,
} from '../hooks/use-dashboard-metrics'

const emptyPersonnel = personnelSearchSchema.parse({})
const emptyTickets = ticketSearchSchema.parse({})
const linkClass =
  'block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring'

function KpiCard({
  label,
  value,
  loading,
  hint,
}: {
  label: string
  value: number | null
  loading: boolean
  hint?: string
}) {
  return (
    <Card className="h-full transition-colors hover:bg-muted/30">
      <CardHeader className="min-h-14">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {value === null || loading ? (
          <Skeleton className="h-8 w-16" />
        ) : (
          <p className="text-2xl font-semibold tabular-nums">{value}</p>
        )}
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  )
}

export function DashboardKpis() {
  const { can } = useAuth()
  const personnel = usePersonnelDashboard()
  const tickets = useTicketDashboard()
  const activeTickets = tickets.data
    ? tickets.data.active.open +
      tickets.data.active.inProgress +
      tickets.data.active.paused
    : null

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
      {can('personnel.view') ? (
        <Link to="/personal" search={emptyPersonnel} className={linkClass}>
          <KpiCard
            label="Personal activo"
            value={personnel.data?.byAdministrativeStatus.active ?? null}
            loading={personnel.isLoading}
            hint="Estado administrativo activo"
          />
        </Link>
      ) : null}
      {can('tickets.view') ? (
        <Link to="/tiquets" search={emptyTickets} className={linkClass}>
          <KpiCard
            label="Tiquets activos"
            value={activeTickets}
            loading={tickets.isLoading}
            hint="Abiertos, en atención o pausados"
          />
        </Link>
      ) : null}
    </div>
  )
}

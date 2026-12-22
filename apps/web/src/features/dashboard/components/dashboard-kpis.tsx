import { Link } from '@tanstack/react-router'

import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { Capability } from '@/features/auth'
import { mediaSearchSchema } from '@/features/media'
import { personnelSearchSchema } from '@/features/personnel'
import { ticketSearchSchema } from '@/features/tickets'
import type { DashboardSummary } from '../hooks/use-dashboard-summary'

const emptyPersonnel = personnelSearchSchema.parse({})
const emptyMedia = mediaSearchSchema.parse({})
const emptyTickets = ticketSearchSchema.parse({})
const linkClass =
  'block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring'

function KpiCard({
  label,
  value,
  loading,
}: {
  label: string
  value: number | null
  loading: boolean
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
      </CardContent>
    </Card>
  )
}

export function DashboardKpis({
  summary,
  can,
}: {
  summary: DashboardSummary
  can: (capability: Capability) => boolean
}) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {can('personnel.view') ? (
        <Link to="/personal" search={emptyPersonnel} className={linkClass}>
          <KpiCard
            label="Personas"
            value={summary.personnel}
            loading={summary.loading}
          />
        </Link>
      ) : null}
      {can('media.view') ? (
        <Link to="/medios" search={emptyMedia} className={linkClass}>
          <KpiCard
            label="Medios de acceso"
            value={summary.media}
            loading={summary.loading}
          />
        </Link>
      ) : null}
      {can('tickets.view') ? (
        <Link to="/tiquetes" search={emptyTickets} className={linkClass}>
          <KpiCard
            label="Tiquetes"
            value={summary.tickets}
            loading={summary.loading}
          />
        </Link>
      ) : null}
      <Link
        to="/notificaciones"
        search={{ page: 1, unread: '' }}
        className={linkClass}
      >
        <KpiCard
          label="Notificaciones sin leer"
          value={summary.unread}
          loading={false}
        />
      </Link>
    </div>
  )
}

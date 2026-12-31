import { Link } from '@tanstack/react-router'

import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/features/auth'
import { mediaSearchSchema } from '@/features/media'
import { useUnreadNotifications } from '@/features/notifications'
import { personnelSearchSchema } from '@/features/personnel'
import { ticketSearchSchema } from '@/features/tickets'
import {
  useMediaDashboard,
  usePersonnelDashboard,
  useTicketDashboard,
} from '../hooks/use-dashboard-metrics'

const emptyPersonnel = personnelSearchSchema.parse({})
const availableMedia = mediaSearchSchema.parse({ status: 'available' })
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
  const media = useMediaDashboard()
  const tickets = useTicketDashboard()
  const unread = useUnreadNotifications()
  const activeTickets = tickets.data
    ? tickets.data.active.open +
      tickets.data.active.inProgress +
      tickets.data.active.paused
    : null

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
      {can('media.view') ? (
        <Link to="/medios" search={availableMedia} className={linkClass}>
          <KpiCard
            label="Medios disponibles"
            value={media.data?.stock.available ?? null}
            loading={media.isLoading}
            hint="Stock listo para asignar"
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
      <Link
        to="/notificaciones"
        search={{ page: 1, unread: '' }}
        className={linkClass}
      >
        <KpiCard
          label="Notificaciones sin leer"
          value={unread}
          loading={false}
        />
      </Link>
    </div>
  )
}

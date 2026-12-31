import { Link } from '@tanstack/react-router'

import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/features/auth'
import { deliverySearchSchema } from '@/features/deliveries'
import { personnelSearchSchema } from '@/features/personnel'
import { formatDuration, ticketSearchSchema } from '@/features/tickets'
import {
  useMediaDashboard,
  usePersonnelDashboard,
  useTicketDashboard,
} from '../hooks/use-dashboard-metrics'

const emptyPersonnel = personnelSearchSchema.parse({})
const inProcessPersonnel = personnelSearchSchema.parse({ inProcess: 'true' })
const withoutAccessPersonnel = personnelSearchSchema.parse({
  accessSituation: 'without_access',
})
const emptyTickets = ticketSearchSchema.parse({})
const resolvedTickets = ticketSearchSchema.parse({ status: 'resolved' })
const pendingSearch = deliverySearchSchema.parse({})
const linkClass =
  'block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring'

function KpiCard({
  label,
  value,
  loading,
  hint,
}: {
  label: string
  value: string | number | null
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
          <p
            className={
              typeof value === 'string'
                ? 'text-xl font-semibold tabular-nums'
                : 'text-2xl font-semibold tabular-nums'
            }
          >
            {value}
          </p>
        )}
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  )
}

function PersonnelKpis() {
  const { can } = useAuth()
  const query = usePersonnelDashboard()
  if (!can('personnel.view')) return null
  const data = query.data
  return (
    <>
      <Link to="/personal" search={emptyPersonnel} className={linkClass}>
        <KpiCard
          label="Personal activo"
          value={data?.byAdministrativeStatus.active ?? null}
          loading={query.isLoading}
          hint={data ? `de ${data.total} registrados` : undefined}
        />
      </Link>
      <Link to="/personal" search={inProcessPersonnel} className={linkClass}>
        <KpiCard
          label="Personal en proceso"
          value={data?.byAccessSituation.inProcess ?? null}
          loading={query.isLoading}
          hint="Tiquet activo o medio sin entregar"
        />
      </Link>
      <Link
        to="/personal"
        search={withoutAccessPersonnel}
        className={linkClass}
      >
        <KpiCard
          label="Personal sin acceso"
          value={data?.byAccessSituation.withoutAccess ?? null}
          loading={query.isLoading}
          hint="Activos sin medio listo"
        />
      </Link>
    </>
  )
}

function MediaKpis() {
  const { can } = useAuth()
  const query = useMediaDashboard()
  if (!can('media.view')) return null
  const pending = query.data?.pendingDeliveries
  return (
    <Link to="/por-entregar" search={pendingSearch} className={linkClass}>
      <KpiCard
        label="Entregas pendientes"
        value={pending?.total ?? null}
        loading={query.isLoading}
        hint={
          pending
            ? `${pending.pendingProgramming} sin programación · ${pending.pendingResponsiva} sin responsiva`
            : undefined
        }
      />
    </Link>
  )
}

function durationValue(seconds: number | null | undefined): string | null {
  if (seconds === undefined) return null
  return seconds === null ? '—' : formatDuration(seconds)
}

function TicketKpis() {
  const { can } = useAuth()
  const query = useTicketDashboard()
  if (!can('tickets.view')) return null
  const data = query.data
  const active = data
    ? data.active.open + data.active.inProgress + data.active.paused
    : null
  return (
    <>
      <Link to="/tiquets" search={emptyTickets} className={linkClass}>
        <KpiCard
          label="Tiquets activos"
          value={active}
          loading={query.isLoading}
          hint={
            data
              ? `${data.active.open} abiertos · ${data.active.aging.overSevenDays} con más de 7 días`
              : undefined
          }
        />
      </Link>
      <Link to="/tiquets" search={resolvedTickets} className={linkClass}>
        <KpiCard
          label="Resolución promedio"
          value={durationValue(data?.avgResolutionSeconds)}
          loading={query.isLoading}
          hint="Tiquets resueltos"
        />
      </Link>
    </>
  )
}

export function DashboardKpis() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <PersonnelKpis />
      <MediaKpis />
      <TicketKpis />
    </div>
  )
}

import { Link } from '@tanstack/react-router'

import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { deliverySearchSchema } from '@/features/deliveries'
import { personnelSearchSchema } from '@/features/personnel'
import { formatDuration, ticketSearchSchema } from '@/features/tickets'
import {
  useMediaDashboard,
  usePersonnelDashboard,
  useTicketDashboard,
} from '../hooks/use-dashboard-metrics'

const emptyPersonnel = personnelSearchSchema.parse({})
const inProcessSearch = personnelSearchSchema.parse({ inProcess: 'true' })
const withoutAccessSearch = personnelSearchSchema.parse({
  accessSituation: 'without_access',
})
const pendingSearch = deliverySearchSchema.parse({})
const emptyTickets = ticketSearchSchema.parse({})
const resolvedTickets = ticketSearchSchema.parse({ status: 'resolved' })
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
          <p className="text-2xl font-semibold tabular-nums">{value}</p>
        )}
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  )
}

function PersonnelKpis() {
  const query = usePersonnelDashboard()
  if (!query.enabled) return null
  const data = query.data
  return (
    <>
      <Link to="/personal" search={emptyPersonnel} className={linkClass}>
        <KpiCard
          label="Personal activo"
          value={data?.byAdministrativeStatus.active ?? null}
          loading={query.isLoading}
          hint={data ? `${data.total} registrados` : undefined}
        />
      </Link>
      <Link to="/personal" search={inProcessSearch} className={linkClass}>
        <KpiCard
          label="En proceso"
          value={data?.byAccessSituation.inProcess ?? null}
          loading={query.isLoading}
          hint="Tiquet activo o medio sin entregar"
        />
      </Link>
      <Link to="/personal" search={withoutAccessSearch} className={linkClass}>
        <KpiCard
          label="Sin acceso"
          value={data?.byAccessSituation.withoutAccess ?? null}
          loading={query.isLoading}
          hint="Activos sin medio listo"
        />
      </Link>
    </>
  )
}

function MediaKpis() {
  const query = useMediaDashboard()
  if (!query.enabled) return null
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

function TicketKpis() {
  const query = useTicketDashboard()
  if (!query.enabled) return null
  const data = query.data
  const active = data
    ? data.active.open + data.active.inProgress + data.active.paused
    : null
  const resolution =
    data === undefined
      ? null
      : data.avgResolutionSeconds == null
        ? '—'
        : formatDuration(data.avgResolutionSeconds)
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
          value={resolution}
          loading={query.isLoading}
          hint="Tiquets resueltos"
        />
      </Link>
    </>
  )
}

export function DashboardKpis() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <PersonnelKpis />
      <MediaKpis />
      <TicketKpis />
    </div>
  )
}

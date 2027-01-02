import { Link } from '@tanstack/react-router'

import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { deliverySearchSchema } from '@/features/deliveries'
import { personnelSearchSchema } from '@/features/personnel'
import { provisionalSearchSchema } from '@/features/provisional-access'
import { formatDuration, ticketSearchSchema } from '@/features/tickets'
import {
  useMediaDashboard,
  usePersonnelDashboard,
  useProvisionalDashboard,
  useTicketDashboard,
} from '../hooks/use-dashboard-metrics'
import type { DashboardProfile } from '../domain/profiles'

const emptyPersonnel = personnelSearchSchema.parse({})
const inProcessPersonnel = personnelSearchSchema.parse({ inProcess: 'true' })
const withoutAccessPersonnel = personnelSearchSchema.parse({
  accessSituation: 'without_access',
})
const pendingDeliveries = deliverySearchSchema.parse({})
const emptyTickets = ticketSearchSchema.parse({})
const resolvedTickets = ticketSearchSchema.parse({ status: 'resolved' })
const myTickets = ticketSearchSchema.parse({ requested: 'me' })
const myResolvedTickets = ticketSearchSchema.parse({
  requested: 'me',
  status: 'resolved',
})
const emptyProvisional = provisionalSearchSchema.parse({})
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
  const situation = data?.byAccessSituation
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
          value={situation?.inProcess ?? null}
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
          value={situation?.withoutAccess ?? null}
          loading={query.isLoading}
          hint="Activos sin medio listo"
        />
      </Link>
    </>
  )
}

function MediaKpi() {
  const query = useMediaDashboard()
  if (!query.enabled) return null
  const pending = query.data?.pendingDeliveries
  return (
    <Link to="/por-entregar" search={pendingDeliveries} className={linkClass}>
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

function GeneralTicketKpis() {
  const query = useTicketDashboard()
  if (!query.enabled) return null
  const data = query.data
  const active = data
    ? data.active.open + data.active.inProgress + data.active.paused
    : null
  const resolution = data
    ? data.avgResolutionSeconds == null
      ? '—'
      : formatDuration(data.avgResolutionSeconds)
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
          value={resolution}
          loading={query.isLoading}
          hint="Tiquets resueltos"
        />
      </Link>
    </>
  )
}

function RequestedTicketKpis() {
  const query = useTicketDashboard()
  if (!query.enabled) return null
  const requested = query.data?.mine.requested
  return (
    <>
      <Link to="/tiquets" search={myTickets} className={linkClass}>
        <KpiCard
          label="Mis tiquets activos"
          value={requested?.active ?? null}
          loading={query.isLoading}
          hint={requested ? `${requested.total} creados en total` : undefined}
        />
      </Link>
      <Link to="/tiquets" search={myResolvedTickets} className={linkClass}>
        <KpiCard
          label="Mis tiquets resueltos"
          value={requested?.byStatus.resolved ?? null}
          loading={query.isLoading}
          hint="Creados por ti"
        />
      </Link>
    </>
  )
}

function ProvisionalKpis() {
  const query = useProvisionalDashboard()
  if (!query.enabled) return null
  return (
    <>
      <Link
        to="/acceso-provisional"
        search={emptyProvisional}
        className={linkClass}
      >
        <KpiCard
          label="Accesos provisionales hoy"
          value={query.data?.total ?? null}
          loading={query.isLoading}
          hint="Registros del día en tu alcance"
        />
      </Link>
      <Link
        to="/acceso-provisional"
        search={emptyProvisional}
        className={linkClass}
      >
        <KpiCard
          label="Personas únicas hoy"
          value={query.data?.uniquePeople ?? null}
          loading={query.isLoading}
          hint="Acceso provisional"
        />
      </Link>
    </>
  )
}

function KpiSections({ profile }: { profile: DashboardProfile }) {
  if (profile === 'requester') {
    return (
      <>
        <RequestedTicketKpis />
        <PersonnelKpis />
        <MediaKpi />
      </>
    )
  }
  return (
    <>
      {profile === 'provisional' ? <ProvisionalKpis /> : null}
      <PersonnelKpis />
      <MediaKpi />
      <GeneralTicketKpis />
    </>
  )
}

export function DashboardKpis({ profile }: { profile: DashboardProfile }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <KpiSections profile={profile} />
    </div>
  )
}

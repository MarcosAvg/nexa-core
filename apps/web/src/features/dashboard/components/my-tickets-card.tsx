import { Link } from '@tanstack/react-router'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ticketSearchSchema } from '@/features/tickets'
import { useAuth } from '@/features/auth'
import { useTicketDashboard } from '../hooks/use-dashboard-metrics'
import type { TicketDashboard } from '../schemas'
import { StatTile } from './dashboard-parts'

const myTicketsSearch = ticketSearchSchema.parse({ requested: 'me' })

export function MyTicketsCardView({
  data,
  loading,
  error,
  attending,
}: {
  data: TicketDashboard['mine']['requested'] | null
  loading: boolean
  error: boolean
  attending?: number
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Mis tiquets</CardTitle>
        <CardDescription>
          Seguimiento de los tiquets que creaste y, si atiendes, los que tienes
          en atención.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {loading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {error ? (
          <p className="text-xs text-muted-foreground">
            No se pudieron cargar tus tiquets.
          </p>
        ) : null}
        {data ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <StatTile label="Activos" value={data.active} />
              {attending === undefined ? null : (
                <StatTile label="Atendiendo" value={attending} />
              )}
              <StatTile label="Resueltos" value={data.byStatus.resolved ?? 0} />
              <StatTile
                label="Rechazados"
                value={data.byStatus.rejected ?? 0}
              />
              <StatTile
                label="Cancelados"
                value={data.byStatus.cancelled ?? 0}
              />
            </div>
            <Link
              to="/tiquets"
              search={myTicketsSearch}
              className="text-xs font-medium underline underline-offset-2"
            >
              Ver todos mis tiquets
            </Link>
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

export function MyTicketsCard() {
  const query = useTicketDashboard()
  const { can } = useAuth()
  if (!query.enabled) return null
  return (
    <MyTicketsCardView
      data={query.data?.mine.requested ?? null}
      loading={query.isLoading}
      error={Boolean(query.error)}
      attending={
        can('tickets.attend')
          ? (query.data?.mine.attending.active ?? 0)
          : undefined
      }
    />
  )
}

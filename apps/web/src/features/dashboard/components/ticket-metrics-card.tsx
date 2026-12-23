import { useQuery } from '@tanstack/react-query'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/features/auth'
import { fetchTicketMetrics, formatDuration } from '@/features/tickets'

const statusLabels: Record<string, string> = {
  open: 'Abiertos',
  in_progress: 'En atención',
  paused: 'Pausados',
  resolved: 'Resueltos',
  rejected: 'Rechazados',
  cancelled: 'Cancelados',
}

const typeLabels: Record<string, string> = {
  creation: 'Alta',
  modification: 'Modificación',
  termination: 'Baja',
  block: 'Bloqueo',
  failure_report: 'Falla',
  replacement: 'Reposición',
}

function timeValue(seconds: number | null | undefined) {
  return seconds == null ? '—' : formatDuration(seconds)
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-2">
      <p className="text-muted-foreground">{label}</p>
      <p className="font-semibold tabular-nums">{value}</p>
    </div>
  )
}

function MetricsBody({
  data,
}: {
  data: NonNullable<ReturnType<typeof useMetricsData>['data']>
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <MetricTile label="Total" value={String(data.total)} />
        <MetricTile
          label="Resueltos"
          value={String(data.byStatus.resolved ?? 0)}
        />
        <MetricTile
          label="Tiempo promedio de resolución"
          value={timeValue(data.avgResolutionSeconds)}
        />
        <MetricTile
          label="Antigüedad promedio activa"
          value={timeValue(data.avgActiveAgeSeconds)}
        />
      </div>
      <div className="flex flex-wrap gap-1.5 text-xs">
        {Object.entries(statusLabels).map(([key, label]) => (
          <span
            key={key}
            className="rounded-full border px-2 py-0.5 text-muted-foreground"
          >
            {label}: {data.byStatus[key] ?? 0}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 text-xs">
        {Object.entries(typeLabels).map(([key, label]) => (
          <span
            key={key}
            className="rounded-full border px-2 py-0.5 text-muted-foreground"
          >
            {label}: {data.byType[key] ?? 0}
          </span>
        ))}
      </div>
    </>
  )
}

function useMetricsData() {
  const { can } = useAuth()
  const enabled = can('tickets.view')
  const query = useQuery({
    queryKey: ['tickets', 'metrics'],
    queryFn: fetchTicketMetrics,
    enabled,
  })
  return { enabled, ...query }
}

export function TicketMetricsCard() {
  const metrics = useMetricsData()
  if (!metrics.enabled) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle>Métricas de tiquets</CardTitle>
        <CardDescription>Resumen por estado, tipo y tiempo.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {metrics.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudieron cargar las métricas.
          </p>
        ) : null}
        {metrics.data ? (
          <MetricsBody data={metrics.data} />
        ) : (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        )}
      </CardContent>
    </Card>
  )
}

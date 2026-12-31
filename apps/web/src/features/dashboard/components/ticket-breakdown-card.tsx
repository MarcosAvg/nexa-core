import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  ticketOutcomeLabel,
  ticketStatusLabels,
  ticketTypeLabels,
} from '@/features/tickets'
import { useTicketDashboard } from '../hooks/use-dashboard-metrics'

function CountList({
  title,
  counts,
  labelFor,
}: {
  title: string
  counts: Record<string, number>
  labelFor: (key: string) => string
}) {
  const entries = Object.entries(counts)
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      {entries.length === 0 ? (
        <p className="text-xs text-muted-foreground">Sin registros.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5 text-xs">
          {entries.map(([key, count]) => (
            <span key={key} className="rounded-full border px-2 py-0.5">
              {labelFor(key)}: {count}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export function TicketBreakdownCard() {
  const query = useTicketDashboard()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tiquets por estado, tipo y resultado</CardTitle>
        <CardDescription>
          Distribución histórica de los tiquets visibles en tu alcance.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {query.isLoading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {query.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudo cargar el desglose de tiquets.
          </p>
        ) : null}
        {data ? (
          <>
            <CountList
              title="Por estado"
              counts={data.byStatus}
              labelFor={(key) => ticketStatusLabels[key] ?? key}
            />
            <CountList
              title="Por tipo"
              counts={data.byType}
              labelFor={(key) => ticketTypeLabels[key] ?? key}
            />
            <CountList
              title="Por resultado"
              counts={data.byOutcome}
              labelFor={(key) => ticketOutcomeLabel(key) || key}
            />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

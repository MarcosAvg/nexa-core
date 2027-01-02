import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from 'recharts'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import {
  ticketOutcomeLabel,
  ticketStatusLabels,
  ticketTypeLabels,
} from '@/features/tickets'
import { useAuth } from '@/features/auth'
import { useTicketDashboard } from '../hooks/use-dashboard-metrics'
import type { TicketDashboard } from '../schemas'
import { DonutChart, type DonutDatum } from './dashboard-charts'

const STATUS_ORDER = [
  'open',
  'in_progress',
  'paused',
  'resolved',
  'rejected',
  'cancelled',
] as const

const statusConfig = {
  value: { label: 'Tiquets', color: 'var(--primary)' },
} satisfies ChartConfig

const typeConfig = {
  value: { label: 'Tiquets', color: 'var(--info)' },
} satisfies ChartConfig

const OUTCOME_COLORS: Record<string, string> = {
  created: 'var(--success)',
  updated: 'var(--info)',
  blocked: 'var(--warning)',
  terminated: 'var(--destructive)',
  repaired: 'var(--primary)',
  no_change: 'var(--muted-foreground)',
  replaced: 'var(--media-violet)',
  assigned: 'var(--media-blue)',
}

function StatusChart({ counts }: { counts: Record<string, number> }) {
  const rows = STATUS_ORDER.map((status) => ({
    label: ticketStatusLabels[status] ?? status,
    value: counts[status] ?? 0,
  }))
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-medium text-muted-foreground">Por estado</p>
      <ChartContainer config={statusConfig} className="h-56 w-full">
        <BarChart data={rows} accessibilityLayer margin={{ top: 16 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={28}
          />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="value" fill="var(--color-value)" radius={4}>
            <LabelList
              dataKey="value"
              position="top"
              fill="var(--foreground)"
              fontSize={10}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  )
}

function TypeChart({ counts }: { counts: Record<string, number> }) {
  const rows = Object.entries(counts).map(([type, count]) => ({
    label: ticketTypeLabels[type] ?? type,
    value: count,
  }))
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-medium text-muted-foreground">Por tipo</p>
      <ChartContainer config={typeConfig} className="h-56 w-full">
        <BarChart
          data={rows}
          layout="vertical"
          accessibilityLayer
          margin={{ right: 20 }}
        >
          <XAxis
            type="number"
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={110}
            tickLine={false}
            axisLine={false}
          />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="value" fill="var(--color-value)" radius={4}>
            <LabelList
              dataKey="value"
              position="right"
              fill="var(--foreground)"
              fontSize={10}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  )
}

function outcomeData(counts: TicketDashboard['byOutcome']): DonutDatum[] {
  return Object.entries(counts).map(([outcome, count]) => ({
    key: outcome,
    label: ticketOutcomeLabel(outcome) || outcome,
    value: count,
    color: OUTCOME_COLORS[outcome] ?? 'var(--primary)',
  }))
}

export function TicketBreakdownCard() {
  const query = useTicketDashboard()
  const { user } = useAuth()
  if (!query.enabled) return null
  const data = query.data
  const scopeLabel = user?.hasGlobalScope ? 'toda la instancia' : 'tu alcance'

  return (
    <Card>
      <CardHeader>
        <CardTitle>Distribución de tiquets</CardTitle>
        <CardDescription>
          Tiquets por estado, tipo y resultado en {scopeLabel}.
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
          <div className="grid gap-4 [&>*]:min-w-0 lg:grid-cols-3">
            <StatusChart counts={data.byStatus} />
            <TypeChart counts={data.byType} />
            {Object.keys(data.byOutcome).length > 0 ? (
              <DonutChart
                title="Por resultado"
                data={outcomeData(data.byOutcome)}
                centerLabel="Resueltos"
              />
            ) : (
              <div className="flex flex-col gap-1">
                <p className="text-xs font-medium text-muted-foreground">
                  Por resultado
                </p>
                <p className="text-xs text-muted-foreground">
                  Sin tiquets resueltos aún.
                </p>
              </div>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

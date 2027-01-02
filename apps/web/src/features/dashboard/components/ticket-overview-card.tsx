import { Link } from '@tanstack/react-router'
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
import { useAuth } from '@/features/auth'
import { formatDuration, ticketSearchSchema } from '@/features/tickets'
import { useTicketDashboard } from '../hooks/use-dashboard-metrics'
import type { TicketDashboard } from '../schemas'
import { StatTile } from './dashboard-parts'

const openSearch = ticketSearchSchema.parse({ status: 'open' })
const inProgressSearch = ticketSearchSchema.parse({ status: 'in_progress' })
const pausedSearch = ticketSearchSchema.parse({ status: 'paused' })
const mineSearch = ticketSearchSchema.parse({ attending: 'me' })

const AGING_LABELS = [
  ['underOneDay', 'Menos de 1 día'],
  ['oneToThreeDays', '1 a 3 días'],
  ['threeToSevenDays', '3 a 7 días'],
  ['overSevenDays', 'Más de 7 días'],
] as const

const agingConfig = {
  value: { label: 'Tiquets activos', color: 'var(--primary)' },
} satisfies ChartConfig

function timeValue(seconds: number | null) {
  return seconds == null ? '—' : formatDuration(seconds)
}

function AgingChart({ aging }: { aging: Record<string, number> }) {
  const rows = AGING_LABELS.map(([key, label]) => ({
    label,
    value: aging[key] ?? 0,
  }))
  return (
    <ChartContainer config={agingConfig} className="h-48 w-full">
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
            fontSize={11}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}

function ActiveTiles({
  data,
  canAttend,
}: {
  data: TicketDashboard
  canAttend: boolean
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Link to="/tiquets" search={openSearch}>
        <StatTile label="Abiertos" value={data.active.open} />
      </Link>
      <Link to="/tiquets" search={inProgressSearch}>
        <StatTile label="En atención" value={data.active.inProgress} />
      </Link>
      <Link to="/tiquets" search={pausedSearch}>
        <StatTile label="Pausados" value={data.active.paused} />
      </Link>
      {canAttend ? (
        <Link to="/tiquets" search={mineSearch}>
          <StatTile label="Atendiendo" value={data.mine.attending.active} />
        </Link>
      ) : null}
    </div>
  )
}

export function TicketOverviewCard() {
  const query = useTicketDashboard()
  const { can, user } = useAuth()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cola y antigüedad de tiquets</CardTitle>
        <CardDescription>
          Tiquets activos en{' '}
          {user?.hasGlobalScope ? 'toda la instancia' : 'tu alcance'} y tiempo
          promedio de atención.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {query.isLoading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {query.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudieron cargar las métricas de tiquets.
          </p>
        ) : null}
        {data ? (
          <>
            <ActiveTiles data={data} canAttend={can('tickets.attend')} />
            <AgingChart aging={data.active.aging} />
            <div className="grid grid-cols-2 gap-2">
              <StatTile
                label="Resolución promedio"
                value={timeValue(data.avgResolutionSeconds)}
              />
              <StatTile
                label="Antigüedad activa promedio"
                value={timeValue(data.avgActiveAgeSeconds)}
              />
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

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
import { cn } from '@/lib/utils'
import { useDashboardFilters } from '../hooks/dashboard-filters-context'
import { useTicketDashboard } from '../hooks/use-dashboard-metrics'
import { StatTile } from './dashboard-parts'

const mineSearch = ticketSearchSchema.parse({ attending: 'me' })

const AGING_LABELS = [
  ['underOneDay', 'under_1d', 'Menos de 1 día'],
  ['oneToThreeDays', '1_3d', '1 a 3 días'],
  ['threeToSevenDays', '3_7d', '3 a 7 días'],
  ['overSevenDays', 'over_7d', 'Más de 7 días'],
] as const

const agingConfig = {
  value: { label: 'Tiquets activos', color: 'var(--primary)' },
} satisfies ChartConfig

function timeValue(seconds: number | null) {
  return seconds == null ? '—' : formatDuration(seconds)
}

function StatusFilterTile({
  label,
  value,
  status,
}: {
  label: string
  value: number
  status: string
}) {
  const { filters, toggleFilter } = useDashboardFilters()
  const selected = filters.tStatus === status
  return (
    <button
      type="button"
      onClick={() => toggleFilter('tStatus', status)}
      aria-pressed={selected}
      className={cn(
        'rounded-lg text-left focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none',
        selected && 'ring-2 ring-primary',
      )}
    >
      <StatTile label={label} value={value} />
    </button>
  )
}

function agingFromBar(data: { payload?: { age?: unknown } }) {
  const value = data.payload?.age
  return typeof value === 'string' ? value : null
}

function AgingChart({ aging }: { aging: Record<string, number> }) {
  const { toggleFilter } = useDashboardFilters()
  const rows = AGING_LABELS.map(([key, age, label]) => ({
    age,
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
        <Bar
          dataKey="value"
          fill="var(--color-value)"
          radius={4}
          className="cursor-pointer"
          onClick={(data) => {
            const age = agingFromBar(data)
            if (age) toggleFilter('tAge', age)
          }}
        >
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

function TicketTimes({
  resolution,
  activeAge,
}: {
  resolution: number | null
  activeAge: number | null
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <StatTile label="Resolución promedio" value={timeValue(resolution)} />
      <StatTile
        label="Antigüedad activa promedio"
        value={timeValue(activeAge)}
      />
    </div>
  )
}

export function TicketOverviewCard() {
  const query = useTicketDashboard()
  const { can } = useAuth()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cola y antigüedad de tiquets</CardTitle>
        <CardDescription>
          Tiquets activos según tu alcance y tiempo promedio. Selecciona un
          estado o rango de antigüedad para filtrar.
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
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <StatusFilterTile
                label="Abiertos"
                value={data.active.open}
                status="open"
              />
              <StatusFilterTile
                label="En atención"
                value={data.active.inProgress}
                status="in_progress"
              />
              <StatusFilterTile
                label="Pausados"
                value={data.active.paused}
                status="paused"
              />
              {can('tickets.attend') ? (
                <Link to="/tiquets" search={mineSearch}>
                  <StatTile label="Por mí" value={data.active.mine} />
                </Link>
              ) : null}
            </div>
            <AgingChart aging={data.active.aging} />
            <TicketTimes
              resolution={data.avgResolutionSeconds}
              activeAge={data.avgActiveAgeSeconds}
            />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

import { Bar, BarChart, XAxis, YAxis } from 'recharts'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { mediaStatusLabels } from '@/features/media'
import { useMediaDashboard } from '../hooks/use-dashboard-metrics'
import type { MediaDashboard } from '../schemas'

const STATUS_KEYS = [
  'available',
  'assigned',
  'delivered',
  'blocked',
  'retired',
] as const

const STATUS_COLORS: Record<(typeof STATUS_KEYS)[number], string> = {
  available: 'var(--success)',
  assigned: 'var(--info)',
  delivered: 'var(--primary)',
  blocked: 'var(--warning)',
  retired: 'var(--muted-foreground)',
}

const chartConfig = Object.fromEntries(
  STATUS_KEYS.map((status) => [
    status,
    {
      label: mediaStatusLabels[status] ?? status,
      color: STATUS_COLORS[status],
    },
  ]),
) satisfies ChartConfig

function StockChart({ items }: { items: MediaDashboard['byType'] }) {
  return (
    <ChartContainer config={chartConfig} className="h-64 w-full">
      <BarChart data={items} layout="vertical" accessibilityLayer>
        <XAxis
          type="number"
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={110}
          tickLine={false}
          axisLine={false}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        {STATUS_KEYS.map((status) => (
          <Bar
            key={status}
            dataKey={status}
            stackId="stock"
            fill={`var(--color-${status})`}
          />
        ))}
      </BarChart>
    </ChartContainer>
  )
}

export function MediaStockCard() {
  const query = useMediaDashboard()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Stock de medios por tipo</CardTitle>
        <CardDescription>
          Inventario por estado del ciclo de vida de cada tipo de medio.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        {query.isLoading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {query.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudieron cargar las métricas de medios.
          </p>
        ) : null}
        {data && data.byType.length === 0 ? (
          <p className="text-xs text-muted-foreground">Sin tipos de medio.</p>
        ) : null}
        {data && data.byType.length > 0 ? (
          <StockChart items={data.byType} />
        ) : null}
      </CardContent>
    </Card>
  )
}

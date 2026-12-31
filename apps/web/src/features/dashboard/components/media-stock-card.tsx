import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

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
        <CartesianGrid vertical={false} />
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
          tickMargin={10}
          axisLine={false}
        />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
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

function StockTable({ items }: { items: MediaDashboard['byType'] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="text-muted-foreground">
          <tr className="border-b text-left">
            <th className="py-1 pr-2 font-medium">Tipo</th>
            {STATUS_KEYS.map((status) => (
              <th key={status} className="px-1.5 py-1 text-right font-medium">
                {mediaStatusLabels[status] ?? status}
              </th>
            ))}
            <th className="py-1 pl-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((type) => (
            <tr key={type.mediaTypeId} className="border-b last:border-0">
              <td className="py-1 pr-2">{type.name}</td>
              {STATUS_KEYS.map((status) => (
                <td
                  key={status}
                  className="px-1.5 py-1 text-right tabular-nums"
                >
                  {type[status]}
                </td>
              ))}
              <td className="py-1 pl-2 text-right font-medium tabular-nums">
                {type.total}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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
      <CardContent className="flex flex-col gap-3 text-sm">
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
          <>
            <StockChart items={data.byType} />
            <StockTable items={data.byType} />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

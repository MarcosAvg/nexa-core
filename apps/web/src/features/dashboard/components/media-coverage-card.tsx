import { Link } from '@tanstack/react-router'
import { Cell, Pie, PieChart } from 'recharts'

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
import { deliverySearchSchema } from '@/features/deliveries'
import { coveragePercent } from '../domain/coverage'
import { useMediaDashboard } from '../hooks/use-dashboard-metrics'
import type { MediaDashboard } from '../schemas'

const pendingSearch = deliverySearchSchema.parse({})

const SEGMENT_COLORS = {
  ready: 'var(--success)',
  pending: 'var(--warning)',
  missing: 'var(--destructive)',
} as const

const coverageConfig = {
  ready: { label: 'Listos', color: SEGMENT_COLORS.ready },
  pending: { label: 'Pendientes de entrega', color: SEGMENT_COLORS.pending },
  missing: { label: 'Faltan', color: SEGMENT_COLORS.missing },
} satisfies ChartConfig

function CoverageLegend({
  ready,
  pending,
  missing,
}: {
  ready: number
  pending: number
  missing: number
}) {
  const rows = [
    { key: 'ready', label: 'Listos', value: ready },
    { key: 'pending', label: 'Pendientes de entrega', value: pending },
    { key: 'missing', label: 'Faltan', value: missing },
  ] as const
  return (
    <ul className="flex w-full flex-col gap-1 text-left text-[11px]">
      {rows.map((row) => (
        <li key={row.key} className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
            <span
              className="size-2 shrink-0 rounded-[2px]"
              style={{ backgroundColor: SEGMENT_COLORS[row.key] }}
            />
            <span className="truncate">{row.label}</span>
          </span>
          <span className="shrink-0 font-medium tabular-nums">{row.value}</span>
        </li>
      ))}
    </ul>
  )
}

function CoverageDonut({
  items,
  percent,
}: {
  items: Array<{ key: 'ready' | 'pending' | 'missing'; value: number }>
  percent: number
}) {
  const rows = items.map((item) => ({
    ...item,
    fill: `var(--color-${item.key})`,
  }))
  return (
    <div className="relative shrink-0">
      <ChartContainer config={coverageConfig} className="h-24 w-24">
        <PieChart accessibilityLayer>
          <ChartTooltip
            content={<ChartTooltipContent nameKey="key" hideLabel />}
          />
          <Pie
            data={rows}
            dataKey="value"
            nameKey="key"
            innerRadius="56%"
            outerRadius="88%"
            strokeWidth={2}
          >
            {rows.map((row) => (
              <Cell key={row.key} fill={row.fill} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-sm font-semibold tabular-nums">{percent}%</span>
        <span className="text-[9px] text-muted-foreground">cobertura</span>
      </div>
    </div>
  )
}

function CoverageGauge({ item }: { item: MediaDashboard['byType'][number] }) {
  const required = item.requiredPeople
  const ready = item.readyPeople
  const pending = item.pendingPeople
  const missing = Math.max(required - ready - pending, 0)
  const percent = coveragePercent(ready, required)
  if (required === 0) {
    return (
      <li className="flex items-center rounded-lg border p-3 text-xs">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="font-medium">{item.name}</p>
          <p className="text-muted-foreground">Sin demanda</p>
        </div>
      </li>
    )
  }
  const items = [
    { key: 'ready' as const, value: ready },
    { key: 'pending' as const, value: pending },
    { key: 'missing' as const, value: missing },
  ]
  return (
    <li className="flex items-center gap-3 rounded-lg border p-3 text-xs">
      <CoverageDonut items={items} percent={percent ?? 0} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="font-medium">{item.name}</p>
        <CoverageLegend ready={ready} pending={pending} missing={missing} />
        <p className="text-[11px] text-muted-foreground">
          {required} personas requieren este tipo
        </p>
      </div>
    </li>
  )
}

function CoverageList({ items }: { items: MediaDashboard['byType'] }) {
  if (items.length === 0) {
    return <p className="text-xs text-muted-foreground">Sin tipos de medio.</p>
  }
  return (
    <ul className="grid gap-3 2xl:grid-cols-2">
      {items.map((item) => (
        <CoverageGauge key={item.mediaTypeId} item={item} />
      ))}
    </ul>
  )
}

function PendingDeliveries({
  pending,
}: {
  pending: MediaDashboard['pendingDeliveries']
}) {
  return (
    <Link
      to="/por-entregar"
      search={pendingSearch}
      className="block rounded-lg border px-3 py-2 text-xs transition-colors hover:bg-muted/40"
    >
      <p className="font-medium">
        Entregas pendientes:{' '}
        <span className="tabular-nums">{pending.total}</span>
      </p>
      <p className="text-muted-foreground">
        De ellas, requieren programación: {pending.pendingProgramming} ·
        requieren responsiva: {pending.pendingResponsiva}. No forman parte del
        porcentaje de cobertura.
      </p>
    </Link>
  )
}

export function MediaCoverageCard() {
  const query = useMediaDashboard()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cobertura por tipo de medio</CardTitle>
        <CardDescription>
          Porcentaje de personas activas con medio listo sobre las que requieren
          cada tipo según sus accesos autorizados. Listo = asignación activa,
          entregado y, si aplica, programado.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {query.isLoading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {query.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudo cargar la cobertura de medios.
          </p>
        ) : null}
        {data ? (
          <>
            <PendingDeliveries pending={data.pendingDeliveries} />
            <CoverageList items={data.byType} />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

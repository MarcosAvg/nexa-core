import { Link } from '@tanstack/react-router'
import { PolarAngleAxis, RadialBar, RadialBarChart } from 'recharts'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ChartContainer, type ChartConfig } from '@/components/ui/chart'
import { deliverySearchSchema } from '@/features/deliveries'
import { cn } from '@/lib/utils'
import { coveragePercent } from '../domain/coverage'
import { useDashboardFilters } from '../hooks/dashboard-filters-context'
import { useMediaDashboard } from '../hooks/use-dashboard-metrics'
import type { MediaDashboard } from '../schemas'

const pendingSearch = deliverySearchSchema.parse({})

const gaugeConfig = {
  value: { label: 'Cobertura', color: 'var(--primary)' },
} satisfies ChartConfig

function CoverageGauge({ item }: { item: MediaDashboard['byType'][number] }) {
  const { filters, toggleFilter } = useDashboardFilters()
  const percent = coveragePercent(item.readyPeople, item.requiredPeople)
  const missing = Math.max(item.requiredPeople - item.readyPeople, 0)
  const rows = [{ name: item.name, value: percent ?? 0 }]
  const selected = filters.mType === item.mediaTypeId
  return (
    <li>
      <button
        type="button"
        onClick={() => toggleFilter('mType', item.mediaTypeId)}
        aria-pressed={selected}
        className={cn(
          'flex w-full flex-col items-center gap-2 rounded-lg border p-3 text-center text-xs transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none',
          selected && 'border-primary bg-muted/40',
        )}
      >
        <span className="font-medium">{item.name}</span>
        <span className="relative">
          <ChartContainer config={gaugeConfig} className="h-28 w-28">
            <RadialBarChart
              data={rows}
              startAngle={90}
              endAngle={-270}
              innerRadius="72%"
              outerRadius="100%"
            >
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
              <RadialBar
                dataKey="value"
                background
                cornerRadius={8}
                fill="var(--color-value)"
              />
            </RadialBarChart>
          </ChartContainer>
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums">
            {percent == null ? '—' : `${percent}%`}
          </span>
        </span>
        <span className="text-muted-foreground">
          {item.requiredPeople === 0
            ? 'Sin demanda'
            : `${item.readyPeople} de ${item.requiredPeople} listos · faltan ${missing}`}
        </span>
      </button>
    </li>
  )
}

function CoverageList({ items }: { items: MediaDashboard['byType'] }) {
  if (items.length === 0) {
    return <p className="text-xs text-muted-foreground">Sin tipos de medio.</p>
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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

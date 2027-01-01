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
import { coveragePercent } from '../domain/coverage'
import { useMediaDashboard } from '../hooks/use-dashboard-metrics'
import type { MediaDashboard } from '../schemas'

const pendingSearch = deliverySearchSchema.parse({})
const programSearch = deliverySearchSchema.parse({ step: ['program'] })
const responsivaSearch = deliverySearchSchema.parse({ step: ['responsiva'] })

const gaugeConfig = {
  value: { label: 'Cobertura', color: 'var(--primary)' },
} satisfies ChartConfig

function CoverageGauge({ item }: { item: MediaDashboard['byType'][number] }) {
  const percent = coveragePercent(item.readyPeople, item.requiredPeople)
  const missing = Math.max(item.requiredPeople - item.readyPeople, 0)
  const rows = [{ name: item.name, value: percent ?? 0 }]
  return (
    <li className="flex flex-col items-center gap-2 rounded-lg border p-3 text-center text-xs">
      <p className="font-medium">{item.name}</p>
      <div className="relative">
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
      </div>
      <p className="text-muted-foreground">
        {item.requiredPeople === 0
          ? 'Sin demanda'
          : `${item.readyPeople} de ${item.requiredPeople} listos · faltan ${missing}`}
      </p>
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
  const linkClass = 'underline underline-offset-2 hover:text-foreground'
  return (
    <div className="rounded-lg border px-3 py-2 text-xs">
      <p className="font-medium">
        <Link
          to="/por-entregar"
          search={pendingSearch}
          className="hover:underline"
        >
          Entregas pendientes:{' '}
          <span className="tabular-nums">{pending.total}</span>
        </Link>
      </p>
      <p className="text-muted-foreground">
        De ellas,{' '}
        <Link to="/por-entregar" search={programSearch} className={linkClass}>
          requieren programación: {pending.pendingProgramming}
        </Link>{' '}
        ·{' '}
        <Link
          to="/por-entregar"
          search={responsivaSearch}
          className={linkClass}
        >
          requieren responsiva: {pending.pendingResponsiva}
        </Link>
        . No forman parte del porcentaje de cobertura.
      </p>
    </div>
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

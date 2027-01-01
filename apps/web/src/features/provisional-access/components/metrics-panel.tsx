import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { LoadingList } from '@/components/shared/loading-list'
import { RetryAlert } from '@/components/shared/retry-alert'
import { StatusBadge } from '@/components/shared/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { provisionalAccessKeys } from '@/lib/query-keys'

import { fetchProvisionalMetrics } from '../api/provisional-access-api'
import { statusLabel, statusTone } from '../domain/status'
import type { ProvisionalMetrics, ProvisionalSearch } from '../schemas'

const trendConfig = {
  count: { label: 'Registros', color: 'var(--primary)' },
} satisfies ChartConfig

function Kpi({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold tabular-nums">{value}</p>
    </div>
  )
}

function TrendChart({ points }: { points: ProvisionalMetrics['trend'] }) {
  const rows = points.map((point) => ({
    label: point.date.slice(5),
    count: point.count,
  }))
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Tendencia de registros</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={trendConfig} className="h-48 w-full">
          <BarChart data={rows} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} />
            <YAxis
              allowDecimals={false}
              width={28}
              tickLine={false}
              axisLine={false}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="count" fill="var(--color-count)" radius={4} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

function BreakdownBars({
  title,
  items,
}: {
  title: string
  items: Array<{ id?: string; label: string; count: number; percent: number }>
}) {
  const max = Math.max(1, ...items.map((item) => item.count))
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin datos.</p>
        ) : null}
        {items.map((item) => (
          <div key={item.id ?? item.label} className="flex flex-col gap-1">
            <div className="flex justify-between gap-2 text-xs">
              <span className="truncate">{item.label}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {item.count} ({item.percent}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted">
              <div
                className="h-2 rounded-full bg-primary"
                style={{ width: `${(item.count / max) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function peopleColumns(): Array<
  DataTableColumn<ProvisionalMetrics['people'][number]>
> {
  return [
    {
      id: 'person',
      header: 'Persona',
      cell: (person) => (
        <div>
          <p className="font-medium">{person.personName}</p>
          <p className="text-xs text-muted-foreground">
            {person.employeeNumber ?? 'Sin # empleado'} ·{' '}
            {person.organizationalUnitName}
          </p>
        </div>
      ),
    },
    {
      id: 'count',
      header: 'Registros',
      align: 'center',
      cell: (person) => (
        <span
          className={
            person.count >= 3
              ? 'font-semibold text-destructive'
              : 'font-semibold'
          }
        >
          {person.count}
        </span>
      ),
    },
    {
      id: 'reasons',
      header: 'Motivos',
      hideBelow: 'md',
      cell: (person) =>
        person.reasons
          .map((reason) => `${reason.name} (${reason.count})`)
          .join('; '),
    },
    {
      id: 'last',
      header: 'Último',
      hideBelow: 'sm',
      cell: (person) => (
        <StatusBadge tone={statusTone(person.latestStatus)}>
          {statusLabel(person.latestStatus)}
        </StatusBadge>
      ),
    },
  ]
}

function MetricsSummary({ data }: { data: ProvisionalMetrics }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
        <Kpi label="Registros" value={data.total} />
        <Kpi label="Personas únicas" value={data.uniquePeople} />
        <Kpi label="Promedio por persona" value={data.averagePerPerson} />
        <Kpi label="Reincidentes (≥2)" value={data.recurrent} />
        <Kpi label="Frecuentes (≥3)" value={data.frequent} />
        <Kpi label="Motivos distintos" value={data.distinctReasons} />
      </div>
      {data.topReason ? (
        <p className="text-sm text-muted-foreground">
          Motivo principal:{' '}
          <span className="font-medium text-foreground">
            {data.topReason.name}
          </span>{' '}
          ({data.topReason.count} registros)
        </p>
      ) : null}
    </>
  )
}

function BreakdownGrid({ data }: { data: ProvisionalMetrics }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <BreakdownBars
        title="Por motivo"
        items={data.byReason.map((r) => ({
          id: r.reasonId,
          label: r.reasonName,
          count: r.count,
          percent: r.percent,
        }))}
      />
      <BreakdownBars
        title="Por edificio"
        items={data.byBuilding.map((b) => ({
          id: b.id,
          label: b.name,
          count: b.count,
          percent: b.percent,
        }))}
      />
      <BreakdownBars
        title="Por unidad organizacional"
        items={data.byUnit.map((u) => ({
          id: u.id,
          label: u.name,
          count: u.count,
          percent: u.percent,
        }))}
      />
      <BreakdownBars
        title="Estado del medio al registrar"
        items={data.byStatus.map((s) => ({
          id: s.status,
          label: statusLabel(s.status),
          count: s.count,
          percent: s.percent,
        }))}
      />
    </div>
  )
}

function PeopleCard({ data }: { data: ProvisionalMetrics }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Personas con más registros</CardTitle>
      </CardHeader>
      <CardContent>
        <DataTable
          columns={peopleColumns()}
          rows={data.people.slice(0, 10)}
          getRowId={(person) => person.personId}
          empty={<EmptyState title="Sin reincidencias" />}
        />
      </CardContent>
    </Card>
  )
}

function MetricsContent({ data }: { data: ProvisionalMetrics }) {
  return (
    <div className="flex flex-col gap-4">
      <MetricsSummary data={data} />
      <TrendChart points={data.trend} />
      <BreakdownGrid data={data} />
      <PeopleCard data={data} />
    </div>
  )
}

export function MetricsPanel({ query }: { query: ProvisionalSearch }) {
  const key = JSON.stringify({ ...query, token: '', page: 1 })
  const metrics = useQuery({
    queryKey: provisionalAccessKeys.metrics(key),
    queryFn: () => fetchProvisionalMetrics(query),
    placeholderData: keepPreviousData,
  })
  if (metrics.isLoading) return <LoadingList />
  if (metrics.error) {
    return (
      <RetryAlert
        error={metrics.error}
        onRetry={() => void metrics.refetch()}
      />
    )
  }
  if (!metrics.data) return null
  if (metrics.data.total === 0) {
    return (
      <EmptyState
        title="Sin datos para el periodo"
        description="Ajusta los filtros para ver métricas de acceso provisional."
      />
    )
  }
  return <MetricsContent data={metrics.data} />
}

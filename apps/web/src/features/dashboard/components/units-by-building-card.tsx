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
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { unitsChart, type UnitSeriesEntry } from '../domain/chart-data'
import { usePersonnelDashboard } from '../hooks/use-dashboard-metrics'
import type { PersonnelDashboard } from '../schemas'

function unitConfig(units: UnitSeriesEntry[]): ChartConfig {
  return Object.fromEntries(
    units.map((unit) => [
      unit.key,
      { label: unit.unitName, color: unit.color },
    ]),
  )
}

function UnitsChart({
  units,
  rows,
}: {
  units: UnitSeriesEntry[]
  rows: ReturnType<typeof unitsChart>['rows']
}) {
  if (rows.length === 0) return null
  return (
    <ChartContainer
      config={unitConfig(units)}
      className="w-full"
      style={{ height: Math.max(150, rows.length * 52) }}
    >
      <BarChart data={rows} layout="vertical" accessibilityLayer>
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
        {units.map((unit) => (
          <Bar
            key={unit.key}
            dataKey={unit.key}
            stackId="units"
            fill={`var(--color-${unit.key})`}
          />
        ))}
      </BarChart>
    </ChartContainer>
  )
}

function UnitsList({
  data,
  units,
}: {
  data: PersonnelDashboard
  units: UnitSeriesEntry[]
}) {
  if (data.unitsByBuilding.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Sin unidades con personal.
      </p>
    )
  }
  return (
    <ul className="flex flex-col gap-2 text-xs">
      {data.unitsByBuilding.map((building) => {
        const buildingUnits = units.filter(
          (unit) => unit.buildingId === building.buildingId,
        )
        const total = buildingUnits.reduce((sum, unit) => sum + unit.total, 0)
        return (
          <li key={building.buildingId} className="flex flex-col gap-1">
            <div className="flex items-center justify-between font-medium">
              <span>{building.buildingName}</span>
              <span className="tabular-nums">{total}</span>
            </div>
            <ul className="ml-3 flex flex-col gap-1 border-l pl-3 text-muted-foreground">
              {buildingUnits.map((unit) => (
                <li
                  key={unit.key}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className="size-2 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: unit.color }}
                    />
                    {unit.unitName}
                  </span>
                  <span className="tabular-nums">{unit.total}</span>
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ul>
  )
}

export function UnitsByBuildingCard() {
  const query = usePersonnelDashboard()
  if (!query.enabled) return null
  const data = query.data
  const chart = data ? unitsChart(data) : null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Unidades por edificio</CardTitle>
        <CardDescription>
          Una barra por edificio dividida por unidad organizacional.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {query.isLoading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {query.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudieron cargar las métricas por unidad.
          </p>
        ) : null}
        {data && chart ? (
          <>
            <UnitsChart units={chart.units} rows={chart.rows} />
            <UnitsList data={data} units={chart.units} />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

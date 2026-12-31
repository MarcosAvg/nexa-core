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
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { usePersonnelDashboard } from '../hooks/use-dashboard-metrics'
import type { PersonnelDashboard } from '../schemas'

const chartConfig = {
  total: { label: 'Total', color: 'var(--info)' },
  active: { label: 'Activos', color: 'var(--success)' },
} satisfies ChartConfig

function BuildingChart({
  buildings,
}: {
  buildings: PersonnelDashboard['byBuilding']
}) {
  const rows = buildings.map((building) => ({
    name: building.buildingName,
    total: building.total,
    active: building.active,
  }))
  return (
    <ChartContainer config={chartConfig} className="h-56 w-full">
      <BarChart data={rows} accessibilityLayer margin={{ top: 16 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="name"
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
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="total" fill="var(--color-total)" radius={4}>
          <LabelList
            dataKey="total"
            position="top"
            fill="var(--foreground)"
            fontSize={10}
          />
        </Bar>
        <Bar dataKey="active" fill="var(--color-active)" radius={4}>
          <LabelList
            dataKey="active"
            position="top"
            fill="var(--foreground)"
            fontSize={10}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}

function FloorList({ data }: { data: PersonnelDashboard }) {
  return (
    <ul className="flex flex-col gap-2 text-xs">
      {data.byBuilding.map((building) => (
        <li key={building.buildingId} className="flex flex-col gap-1">
          <p className="font-medium">{building.buildingName}</p>
          <ul className="ml-3 flex flex-col gap-1 border-l pl-3 text-muted-foreground">
            {data.byFloor
              .filter((floor) => floor.buildingId === building.buildingId)
              .map((floor) => (
                <li
                  key={floor.floorId}
                  className="flex items-center justify-between"
                >
                  <span>{floor.floorName}</span>
                  <span className="tabular-nums">{floor.total}</span>
                </li>
              ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}

export function PersonnelLocationCard() {
  const query = usePersonnelDashboard()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal por edificio y piso</CardTitle>
        <CardDescription>
          Ubicación administrativa del personal.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {query.isLoading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {query.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudieron cargar las métricas de ubicación.
          </p>
        ) : null}
        {data && data.byBuilding.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Sin personal registrado.
          </p>
        ) : null}
        {data ? (
          <>
            <BuildingChart buildings={data.byBuilding} />
            <FloorList data={data} />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

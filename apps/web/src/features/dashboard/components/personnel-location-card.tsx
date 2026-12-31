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
import { buildingFloorChart, type FloorSeriesEntry } from '../domain/chart-data'
import { usePersonnelDashboard } from '../hooks/use-dashboard-metrics'
import type { PersonnelDashboard } from '../schemas'

function floorConfig(floors: FloorSeriesEntry[]): ChartConfig {
  return Object.fromEntries(
    floors.map((floor) => [
      floor.key,
      { label: floor.floorName, color: floor.color },
    ]),
  )
}

function BuildingChart({ data }: { data: PersonnelDashboard }) {
  const { floors, rows } = buildingFloorChart(data)
  return (
    <ChartContainer config={floorConfig(floors)} className="h-56 w-full">
      <BarChart data={rows} accessibilityLayer>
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
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        {floors.length > 0 ? (
          floors.map((floor) => (
            <Bar
              key={floor.key}
              dataKey={floor.key}
              stackId="floors"
              fill={`var(--color-${floor.key})`}
            />
          ))
        ) : (
          <Bar dataKey="total" fill="var(--chart-1)" />
        )}
      </BarChart>
    </ChartContainer>
  )
}

function FloorList({
  data,
  floors,
}: {
  data: PersonnelDashboard
  floors: FloorSeriesEntry[]
}) {
  return (
    <ul className="flex flex-col gap-2 text-xs">
      {data.byBuilding.map((building) => (
        <li key={building.buildingId} className="flex flex-col gap-1">
          <div className="flex items-center justify-between font-medium">
            <span>{building.buildingName}</span>
            <span className="tabular-nums">{building.total}</span>
          </div>
          <ul className="ml-3 flex flex-col gap-1 border-l pl-3 text-muted-foreground">
            {floors
              .filter((floor) => floor.buildingId === building.buildingId)
              .map((floor) => (
                <li
                  key={floor.floorId}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className="size-2 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: floor.color }}
                    />
                    {floor.floorName}
                  </span>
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
  const floors = data ? buildingFloorChart(data).floors : []

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal por edificio y piso</CardTitle>
        <CardDescription>
          Una barra por edificio dividida por piso, con su total.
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
            <BuildingChart data={data} />
            <FloorList data={data} floors={floors} />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

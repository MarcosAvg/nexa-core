import { Cell, Pie, PieChart } from 'recharts'

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'

export type DonutDatum = {
  key: string
  label: string
  value: number
  color: string
}

export function DonutChart({
  title,
  data,
}: {
  title: string
  data: DonutDatum[]
}) {
  const config: ChartConfig = Object.fromEntries(
    data.map((item) => [item.key, { label: item.label, color: item.color }]),
  )
  const rows = data.map((item) => ({
    ...item,
    fill: `var(--color-${item.key})`,
  }))
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <ChartContainer config={config} className="mx-auto h-52 w-full">
        <PieChart accessibilityLayer>
          <ChartTooltip
            content={<ChartTooltipContent nameKey="key" hideLabel />}
          />
          <Pie
            data={rows}
            dataKey="value"
            nameKey="key"
            innerRadius={50}
            outerRadius={72}
            strokeWidth={2}
          >
            {rows.map((row) => (
              <Cell key={row.key} fill={row.fill} />
            ))}
          </Pie>
          <ChartLegend content={<ChartLegendContent nameKey="key" />} />
        </PieChart>
      </ChartContainer>
    </div>
  )
}

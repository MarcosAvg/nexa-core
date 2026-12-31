import { Cell, Pie, PieChart } from 'recharts'

import {
  ChartContainer,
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

function DonutLegend({ data }: { data: DonutDatum[] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0)
  return (
    <ul className="flex flex-col gap-1 text-xs">
      {data.map((item) => {
        const percent = total > 0 ? Math.round((item.value / total) * 100) : 0
        return (
          <li
            key={item.key}
            className="flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="size-2 shrink-0 rounded-[2px]"
                style={{ backgroundColor: item.color }}
              />
              {item.label}
            </span>
            <span className="font-medium tabular-nums">
              {item.value} ({percent}%)
            </span>
          </li>
        )
      })}
    </ul>
  )
}

export function DonutChart({
  title,
  data,
  centerLabel,
}: {
  title: string
  data: DonutDatum[]
  centerLabel?: string
}) {
  const config: ChartConfig = Object.fromEntries(
    data.map((item) => [item.key, { label: item.label, color: item.color }]),
  )
  const rows = data.map((item) => ({
    ...item,
    fill: `var(--color-${item.key})`,
  }))
  const total = data.reduce((sum, item) => sum + item.value, 0)
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <div className="relative">
        <ChartContainer config={config} className="mx-auto h-44 w-full">
          <PieChart accessibilityLayer>
            <ChartTooltip
              content={<ChartTooltipContent nameKey="key" hideLabel />}
            />
            <Pie
              data={rows}
              dataKey="value"
              nameKey="key"
              innerRadius={44}
              outerRadius={64}
              strokeWidth={2}
            >
              {rows.map((row) => (
                <Cell key={row.key} fill={row.fill} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        {centerLabel ? (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-semibold tabular-nums">{total}</span>
            <span className="text-[10px] text-muted-foreground">
              {centerLabel}
            </span>
          </div>
        ) : null}
      </div>
      <DonutLegend data={data} />
    </div>
  )
}

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import {
  formatGrowthPercent,
  type GrowthBreakdownKind,
  type GrowthRow,
} from '../domain/growth'
import type { PersonnelGrowth } from '../schemas'
import { StatTile } from './dashboard-parts'

export type GrowthMediaTypeOption = { id: string; name: string }

export function GrowthSummary({
  totals,
}: {
  totals: PersonnelGrowth['totals']
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatTile label="Inicial" value={totals.initial} />
      <StatTile label="Final" value={totals.final} />
      <StatTile label="Incremento" value={totals.increment} />
      <StatTile
        label="Porcentaje"
        value={formatGrowthPercent(totals.percent)}
      />
    </div>
  )
}

function DateField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium">
        {label}
      </label>
      <Input
        id={id}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

export function GrowthFilters({
  from,
  to,
  mediaTypeId,
  mediaTypes,
  onFromChange,
  onToChange,
  onMediaTypeChange,
}: {
  from: string
  to: string
  mediaTypeId: string
  mediaTypes: GrowthMediaTypeOption[]
  onFromChange: (value: string) => void
  onToChange: (value: string) => void
  onMediaTypeChange: (value: string) => void
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <DateField
        id="growth-from"
        label="Desde"
        value={from}
        onChange={onFromChange}
      />
      <DateField
        id="growth-to"
        label="Hasta"
        value={to}
        onChange={onToChange}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="growth-media-type" className="text-xs font-medium">
          Tipo de medio
        </label>
        <Select
          id="growth-media-type"
          value={mediaTypeId}
          onChange={(event) => onMediaTypeChange(event.target.value)}
        >
          <option value="">Todos</option>
          {mediaTypes.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
      </div>
    </div>
  )
}

export function GrowthTabs({
  breakdown,
  onChange,
}: {
  breakdown: GrowthBreakdownKind
  onChange: (value: GrowthBreakdownKind) => void
}) {
  const items: Array<{ value: GrowthBreakdownKind; label: string }> = [
    { value: 'unit', label: 'Unidad' },
    { value: 'building', label: 'Edificio' },
    { value: 'floor', label: 'Piso' },
  ]
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Button
          key={item.value}
          type="button"
          size="sm"
          className="min-h-11"
          variant={breakdown === item.value ? 'default' : 'outline'}
          aria-pressed={breakdown === item.value}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </Button>
      ))}
    </div>
  )
}

export function GrowthBreakdown({ rows }: { rows: GrowthRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Sin datos en el periodo.</p>
    )
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="py-1.5 pr-3 font-medium">Grupo</th>
            <th className="px-2 py-1.5 text-right font-medium">Inicial</th>
            <th className="px-2 py-1.5 text-right font-medium">Final</th>
            <th className="px-2 py-1.5 text-right font-medium">Incremento</th>
            <th className="py-1.5 pl-2 text-right font-medium">Porcentaje</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t">
              <td className="py-1.5 pr-3">
                <span className="font-medium">{row.label}</span>
                {row.detail && row.detail.length > 0 ? (
                  <span className="block text-xs text-muted-foreground">
                    {row.detail.join(', ')}
                  </span>
                ) : null}
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">
                {row.initial}
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">
                {row.final}
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">
                {row.increment}
              </td>
              <td className="py-1.5 pl-2 text-right tabular-nums">
                {formatGrowthPercent(row.percent)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

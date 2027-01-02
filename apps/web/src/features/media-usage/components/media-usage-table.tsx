import { StatusBadge } from '@/components/shared/status-badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { usageLevelLabels, usageLevelTone } from '../domain/usage'
import type {
  MatchedUsageRow,
  UnmatchedUsageRow,
  UsageDuplicate,
} from '../schemas'

function personName(row: MatchedUsageRow): string {
  return `${row.firstName} ${row.lastName}`
}

function daysLabel(days: number | null): string {
  return days === null ? '—' : `${days} días`
}

export function UsageMatchedTable({ rows }: { rows: MatchedUsageRow[] }) {
  const ordered = [...rows].sort(
    (left, right) =>
      left.organizationalUnitName.localeCompare(
        right.organizationalUnitName,
        'es',
      ) || left.lastName.localeCompare(right.lastName, 'es'),
  )
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nombre</TableHead>
            <TableHead>Unidad</TableHead>
            <TableHead>Folio</TableHead>
            <TableHead>Conteo</TableHead>
            <TableHead>Días sin uso</TableHead>
            <TableHead>Nivel</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ordered.map((row) => (
            <TableRow key={`${row.personId}-${row.mediaId}`}>
              <TableCell className="font-medium">{personName(row)}</TableCell>
              <TableCell>{row.organizationalUnitName}</TableCell>
              <TableCell>{row.mediaIdentifier ?? 'Sin folio'}</TableCell>
              <TableCell>{row.count}</TableCell>
              <TableCell>{daysLabel(row.daysInactive)}</TableCell>
              <TableCell>
                <StatusBadge tone={usageLevelTone[row.usageLevel]}>
                  {usageLevelLabels[row.usageLevel]}
                </StatusBadge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function UsageDuplicates({
  duplicates,
}: {
  duplicates: UsageDuplicate[]
}) {
  if (duplicates.length === 0) return null
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-warning/35 bg-warning/10 p-3">
      <p className="text-sm font-semibold">Duplicados</p>
      <p className="text-xs text-muted-foreground">
        Se encontraron {duplicates.length} folios repetidos; sus conteos se
        sumaron.
      </p>
      <details className="text-xs">
        <summary className="cursor-pointer font-medium">Ver detalle</summary>
        <ul className="mt-2 flex flex-col gap-1">
          {duplicates.map((item) => (
            <li key={item.folio}>
              <span className="font-medium">{item.folio}</span> ·{' '}
              {item.occurrences} filas · total {item.totalCount}
              <span className="text-muted-foreground">
                {' '}
                ({item.rows.map((row) => `${row.count} usos`).join(', ')})
              </span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}

export function UsageUnmatchedList({ rows }: { rows: UnmatchedUsageRow[] }) {
  if (rows.length === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">No encontrados</h3>
      <p className="text-xs text-muted-foreground">
        Folios del archivo que no coinciden con medios de tu alcance.
      </p>
      <ul className="flex flex-col gap-1 text-sm">
        {rows.map((row) => (
          <li
            key={row.folio}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-card px-3 py-2"
          >
            <span className="font-medium">{row.folio}</span>
            <span>{row.count} usos</span>
            <span className="text-muted-foreground">
              {daysLabel(row.daysInactive)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

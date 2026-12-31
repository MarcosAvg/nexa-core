import { Link } from '@tanstack/react-router'

import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import type { StatusTone } from '@/lib/status-tone'
import { importRowStatusLabels } from '../domain/ticket-import'
import type {
  ImportDecision,
  ImportRowDto,
  ImportRowStatus,
} from '../import-schemas'

const statusTone: Record<ImportRowStatus, StatusTone> = {
  ready: 'success',
  warning: 'warning',
  needs_resolution: 'info',
  error: 'destructive',
}

function candidateContext(candidate: ImportRowDto['candidates'][number]) {
  return [candidate.employeeNumber, candidate.unitName, candidate.buildingName]
    .filter(Boolean)
    .join(' · ')
}

function Candidates({
  row,
  decision,
  isBusy,
  onDecision,
}: {
  row: ImportRowDto
  decision?: ImportDecision
  isBusy: boolean
  onDecision: (key: string, personId: string) => void
}) {
  if (row.candidates.length === 0) return null
  const isChoice = row.status === 'needs_resolution'
  return (
    <section className="flex flex-col gap-2">
      <p className="text-xs font-semibold text-muted-foreground">
        {isChoice ? 'Seleccionar persona' : 'Personas similares'}
      </p>
      <div className="flex flex-col gap-1.5">
        {row.candidates.map((candidate) => (
          <Button
            key={candidate.id}
            type="button"
            variant={
              decision?.targetPersonId === candidate.id ? 'default' : 'outline'
            }
            className="h-auto min-h-11 flex-col items-start gap-0.5 py-2 text-left"
            disabled={isBusy || !isChoice}
            onClick={() => onDecision(row.key, candidate.id)}
          >
            <span>{candidate.fullName}</span>
            {candidateContext(candidate) ? (
              <span className="text-xs font-normal opacity-80">
                {candidateContext(candidate)}
              </span>
            ) : null}
          </Button>
        ))}
      </div>
    </section>
  )
}

function RowIssues({ row }: { row: ImportRowDto }) {
  if (row.issues.length === 0) return null
  return (
    <ul className="flex list-disc flex-col gap-0.5 pl-5 text-xs">
      {row.issues.map((item, index) => (
        <li
          key={`${item.code}-${index}`}
          className={
            item.severity === 'error'
              ? 'text-destructive'
              : 'text-muted-foreground'
          }
        >
          {item.message}
        </li>
      ))}
    </ul>
  )
}

function RowEntries({ row }: { row: ImportRowDto }) {
  if (row.details.entries.length === 0) return null
  return (
    <dl className="grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-3 gap-y-1 text-xs">
      {row.details.entries.map((entry) => (
        <div key={entry.label} className="contents">
          <dt className="text-muted-foreground">{entry.label}</dt>
          <dd className="font-medium break-words">{entry.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function RowChanges({ row }: { row: ImportRowDto }) {
  const changes = row.details.changes ?? []
  if (changes.length === 0) return null
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/50">
          <tr>
            <th className="px-2 py-1.5 font-semibold">Campo</th>
            <th className="px-2 py-1.5 font-semibold">Actual</th>
            <th className="px-2 py-1.5 font-semibold">Nuevo</th>
          </tr>
        </thead>
        <tbody>
          {changes.map((change) => (
            <tr key={change.label} className="border-t">
              <td className="px-2 py-1.5">{change.label}</td>
              <td className="px-2 py-1.5 text-muted-foreground">
                {change.current}
              </td>
              <td className="px-2 py-1.5 font-medium">{change.next}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function RowAccessChanges({ row }: { row: ImportRowDto }) {
  const changes = row.details.accessChanges ?? []
  if (changes.length === 0) return null
  return (
    <div className="flex flex-col gap-1.5 text-xs">
      {changes.map((change) => (
        <div key={change.label} className="rounded-lg border p-2">
          <p className="font-semibold">{change.label}</p>
          {change.added.length > 0 ? (
            <p className="text-success">
              Se añadirán: {change.added.join(', ')}
            </p>
          ) : null}
          {change.removed.length > 0 ? (
            <p className="text-destructive">
              Se quitarán: {change.removed.join(', ')}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  )
}

function RowDuplicates({ row }: { row: ImportRowDto }) {
  if (row.duplicateTickets.length === 0) return null
  return (
    <div className="flex flex-col gap-1 text-xs">
      {row.duplicateTickets.map((ticket) => (
        <Link
          key={ticket.id}
          to="/tiquets/$id"
          params={{ id: ticket.id }}
          className="underline underline-offset-2"
        >
          Tiquet existente #{ticket.id.slice(0, 8)}
        </Link>
      ))}
    </div>
  )
}

export function TicketImportReviewRow({
  row,
  decision,
  isBusy,
  onDecision,
}: {
  row: ImportRowDto
  decision?: ImportDecision
  isBusy: boolean
  onDecision: (key: string, personId: string) => void
}) {
  return (
    <details className="rounded-lg border border-border bg-card p-3 shadow-xs">
      <summary className="flex cursor-pointer flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">{row.summary}</span>
        <StatusBadge tone={statusTone[row.status]}>
          {importRowStatusLabels[row.status]}
        </StatusBadge>
        <span className="text-xs text-muted-foreground">
          Fila {row.rowNumber}
        </span>
      </summary>
      <div className="mt-3 flex flex-col gap-3">
        <RowIssues row={row} />
        <Candidates
          row={row}
          decision={decision}
          isBusy={isBusy}
          onDecision={onDecision}
        />
        <RowEntries row={row} />
        <RowChanges row={row} />
        <RowAccessChanges row={row} />
        <RowDuplicates row={row} />
      </div>
    </details>
  )
}

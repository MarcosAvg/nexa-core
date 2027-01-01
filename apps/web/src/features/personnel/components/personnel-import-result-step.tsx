import { Link } from '@tanstack/react-router'
import { CheckCircle2, TriangleAlert } from 'lucide-react'

import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'
import type { PersonnelImportCommitResult } from '../import-schemas'
import { personnelSearchSchema } from '../schemas'

function ResultSummary({ result }: { result: PersonnelImportCommitResult }) {
  return (
    <div className="flex flex-col items-center gap-2 py-4 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-success/15 text-success">
        <CheckCircle2 aria-hidden="true" className="size-7" />
      </div>
      <p className="text-base font-bold">Importación completada</p>
      <p className="text-sm text-muted-foreground">
        Creadas: {result.created} · Fallidas: {result.failed}
      </p>
    </div>
  )
}

function ResultRows({ rows }: { rows: PersonnelImportCommitResult['rows'] }) {
  return (
    <div className="flex max-h-[40vh] flex-col gap-2 overflow-y-auto pr-1">
      {rows.map((row) => (
        <div
          key={row.key}
          className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card p-2.5 text-xs shadow-xs"
        >
          <span className="flex min-w-0 items-start gap-2">
            {row.status === 'created' ? (
              <CheckCircle2
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-success"
              />
            ) : (
              <TriangleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-destructive"
              />
            )}
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium">Fila {row.rowNumber}</span>
              {row.status === 'failed' && row.message ? (
                <span className="text-destructive">{row.message}</span>
              ) : null}
            </span>
          </span>
          {row.personId ? (
            <Link
              to="/personal"
              search={personnelSearchSchema.parse({
                detailId: row.personId,
              })}
              className="shrink-0 font-medium underline underline-offset-2"
            >
              Ver persona
            </Link>
          ) : null}
        </div>
      ))}
    </div>
  )
}

export function PersonnelImportResultStep({
  result,
  onImportAnother,
  onClose,
}: {
  result: PersonnelImportCommitResult
  onImportAnother: () => void
  onClose: () => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <ResultSummary result={result} />
      <ResultRows rows={result.rows} />
      <ModalFooter>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onImportAnother}>
            Importar otro archivo
          </Button>
          <Button type="button" onClick={onClose}>
            Listo
          </Button>
        </div>
      </ModalFooter>
    </div>
  )
}

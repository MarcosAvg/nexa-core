import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  finishLegacyImport,
  runLegacyStep,
  type ImportedAccount,
  type LegacyImportStepRun,
} from '../api/legacy-import-api'

const STEP_LABELS: Record<string, string> = {
  catalogs: 'Catálogos, ajustes, plantillas y fondo',
  accounts: 'Cuentas y roles',
  personnel: 'Personal, accesos y teléfonos',
  media: 'Medios y asignaciones',
  documents: 'Responsivas y entregas históricas',
  tickets: 'Tiquets abiertos',
  validate: 'Validación final',
}

const STEP_ORDER = [
  'catalogs',
  'accounts',
  'personnel',
  'media',
  'documents',
  'tickets',
  'validate',
]

function AccountCredentials({ accounts }: { accounts: ImportedAccount[] }) {
  const created = accounts.filter((account) => account.temporaryPassword)
  if (created.length === 0) return null
  return (
    <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
      <p className="font-medium">
        Contraseñas temporales: se muestran solo en esta respuesta
      </p>
      <ul className="mt-2 flex flex-col gap-1">
        {created.map((account) => (
          <li key={account.email}>
            {account.email} · {account.roleName} · contraseña:{' '}
            <code>{account.temporaryPassword}</code>
          </li>
        ))}
      </ul>
    </div>
  )
}

type PhaseProgress = { processed: number; total: number }

function readPhase(
  details: Record<string, unknown> | undefined,
  key: string,
): PhaseProgress | null {
  const value = details?.[key]
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  const processed = Number(record.processed)
  const total = Number(record.total)
  if (!Number.isFinite(processed) || !Number.isFinite(total)) return null
  return { processed, total }
}

function percentOf(processed: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(100, Math.round((processed / total) * 100))
}

function StepProgress({ state }: { state: LegacyImportStepRun }) {
  const percent = percentOf(state.processed, state.total)
  const pdf = readPhase(state.details, 'pdf')
  const legacy = readPhase(state.details, 'legacy')
  return (
    <div className="mt-1 flex min-w-48 flex-col gap-1">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={`Progreso ${percent}%`}
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {state.status} · {state.processed}/{state.total} · {percent}%
      </p>
      {pdf ? (
        <p className="text-xs text-muted-foreground">
          PDF: {pdf.processed}/{pdf.total} (
          {percentOf(pdf.processed, pdf.total)}%)
          {legacy
            ? ` · Históricas: ${legacy.processed}/${legacy.total} (${percentOf(legacy.processed, legacy.total)}%)`
            : ''}
        </p>
      ) : null}
    </div>
  )
}

function StepRow({
  step,
  state,
  disabled,
  running,
  onRun,
}: {
  step: string
  state: LegacyImportStepRun | undefined
  disabled: boolean
  running: boolean
  onRun: () => void
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{STEP_LABELS[step] ?? step}</p>
        {state ? (
          <StepProgress state={state} />
        ) : (
          <p className="text-xs text-muted-foreground">pendiente</p>
        )}
      </div>
      <Button
        type="button"
        size="sm"
        disabled={disabled || running}
        onClick={onRun}
      >
        {running ? 'Ejecutando…' : 'Ejecutar'}
      </Button>
    </div>
  )
}

function StepsFooter({
  error,
  details,
  allCompleted,
  completed,
  finishPending,
  onFinish,
}: {
  error: boolean
  details: Record<string, unknown> | null
  allCompleted: boolean
  completed: boolean
  finishPending: boolean
  onFinish: () => void
}) {
  return (
    <>
      {error ? (
        <p className="text-sm text-destructive">
          El paso falló; revisa el error e inténtalo de nuevo.
        </p>
      ) : null}
      {details ? (
        <pre className="max-h-64 overflow-auto rounded-lg bg-muted p-2 text-xs">
          {JSON.stringify(details, null, 2)}
        </pre>
      ) : null}
      {allCompleted && !completed ? (
        <Button type="button" disabled={finishPending} onClick={onFinish}>
          Cerrar migración
        </Button>
      ) : null}
    </>
  )
}

function StepList({
  byStep,
  disabled,
  pending,
  runningVariable,
  onRun,
}: {
  byStep: Map<string, LegacyImportStepRun>
  disabled: boolean
  pending: boolean
  runningVariable: string | undefined
  onRun: (step: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      {STEP_ORDER.map((step) => (
        <StepRow
          key={step}
          step={step}
          state={byStep.get(step)}
          disabled={disabled || pending}
          running={pending && runningVariable === step}
          onRun={() => onRun(step)}
        />
      ))}
    </div>
  )
}

export function StepsPanel({
  steps,
  disabled,
  completed,
}: {
  steps: LegacyImportStepRun[]
  disabled: boolean
  completed: boolean
}) {
  const queryClient = useQueryClient()
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['legacy-import', 'status'] })
  const run = useMutation({
    mutationFn: runLegacyStep,
    onSuccess: async () => {
      toast.success('Paso ejecutado')
      await refresh()
    },
  })
  const finish = useMutation({
    mutationFn: finishLegacyImport,
    onSuccess: async () => {
      toast.success('Migración cerrada')
      await refresh()
    },
  })
  const byStep = new Map(steps.map((step) => [step.step, step]))
  const allCompleted = STEP_ORDER.every(
    (step) =>
      byStep.get(step)?.status === 'completed' ||
      (step === 'accounts' && run.data?.step === 'accounts'),
  )
  return (
    <section className="flex flex-col gap-3 rounded-xl border p-4">
      <h2 className="text-base font-semibold">Pasos de importación</h2>
      {run.data?.accounts?.length ? (
        <AccountCredentials accounts={run.data.accounts} />
      ) : null}
      <StepList
        byStep={byStep}
        disabled={disabled || completed}
        pending={run.isPending}
        runningVariable={
          typeof run.variables === 'string' ? run.variables : undefined
        }
        onRun={(step) => run.mutate(step)}
      />
      <StepsFooter
        error={Boolean(run.error)}
        details={run.data?.details ?? null}
        allCompleted={allCompleted}
        completed={completed}
        finishPending={finish.isPending}
        onFinish={() => finish.mutate()}
      />
    </section>
  )
}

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
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
      <div>
        <p className="font-medium">{STEP_LABELS[step] ?? step}</p>
        <p className="text-xs text-muted-foreground">
          {state
            ? `${state.status} · ${state.processed}/${state.total}`
            : 'pendiente'}
        </p>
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

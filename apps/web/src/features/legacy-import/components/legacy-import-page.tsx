import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import {
  createLegacySnapshot,
  diagnoseLegacy,
  fetchLegacyStatus,
  testLegacyConnection,
} from '../api/legacy-import-api'
import { ConflictsPanel } from './conflicts-panel'
import { StepsPanel } from './steps-panel'

function ConnectionPanel({ configured }: { configured: boolean }) {
  const [counts, setCounts] = useState<Record<string, number> | null>(null)
  const test = useMutation({
    mutationFn: testLegacyConnection,
    onSuccess: (result) => {
      setCounts(result.counts)
      toast.success('Conexión con el origen correcta')
    },
  })
  return (
    <section className="flex flex-col gap-3 rounded-xl border p-4">
      <h2 className="text-base font-semibold">Conexión con el origen</h2>
      {!configured ? (
        <p className="text-sm text-destructive">
          Configura LEGACY_DATABASE_URL en el servidor antes de importar.
        </p>
      ) : null}
      <div>
        <Button
          type="button"
          variant="outline"
          disabled={!configured || test.isPending}
          onClick={() => test.mutate()}
        >
          Probar conexión
        </Button>
      </div>
      {counts ? (
        <pre className="max-h-56 overflow-auto rounded-lg bg-muted p-2 text-xs">
          {JSON.stringify(counts, null, 2)}
        </pre>
      ) : null}
      {test.error ? (
        <p className="text-sm text-destructive">
          La conexión con el origen falló.
        </p>
      ) : null}
    </section>
  )
}

function SnapshotPanel({
  configured,
  state,
}: {
  configured: boolean
  state: Awaited<ReturnType<typeof fetchLegacyStatus>>['state']
}) {
  const queryClient = useQueryClient()
  const snapshot = useMutation({
    mutationFn: createLegacySnapshot,
    onSuccess: async () => {
      toast.success('Snapshot creado')
      await queryClient.invalidateQueries({
        queryKey: ['legacy-import', 'status'],
      })
    },
  })
  const locked =
    !configured ||
    snapshot.isPending ||
    state.status === 'importing' ||
    state.status === 'completed'
  return (
    <section className="flex flex-col gap-3 rounded-xl border p-4">
      <h2 className="text-base font-semibold">Snapshot inmutable</h2>
      <p className="text-sm text-muted-foreground">
        Congela el contenido del origen antes de diagnosticar e importar.
      </p>
      <div>
        <Button
          type="button"
          disabled={locked}
          onClick={() => snapshot.mutate()}
        >
          {state.snapshotAt ? 'Recrear snapshot' : 'Crear snapshot'}
        </Button>
      </div>
      {state.snapshotAt ? (
        <p className="text-sm text-muted-foreground">
          Snapshot: {new Date(state.snapshotAt).toLocaleString('es-MX')}
        </p>
      ) : null}
      {snapshot.error ? (
        <p className="text-sm text-destructive">
          No se pudo crear el snapshot.
        </p>
      ) : null}
    </section>
  )
}

function DiagnosePanel({
  ready,
  completed,
}: {
  ready: boolean
  completed: boolean
}) {
  const queryClient = useQueryClient()
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null)
  const diagnose = useMutation({
    mutationFn: diagnoseLegacy,
    onSuccess: async (result) => {
      setSummary(result.summary)
      toast.success('Diagnóstico actualizado')
      await queryClient.invalidateQueries({
        queryKey: ['legacy-import', 'conflicts'],
      })
      await queryClient.invalidateQueries({
        queryKey: ['legacy-import', 'status'],
      })
    },
  })
  return (
    <section className="flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Diagnóstico</h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!ready || completed || diagnose.isPending}
          onClick={() => diagnose.mutate()}
        >
          Diagnóstico
        </Button>
      </div>
      {summary ? (
        <pre className="max-h-64 overflow-auto rounded-lg bg-muted p-2 text-xs">
          {JSON.stringify(summary, null, 2)}
        </pre>
      ) : (
        <p className="text-sm text-muted-foreground">
          Genera el snapshot y ejecuta el diagnóstico para detectar conflictos.
        </p>
      )}
    </section>
  )
}

export function LegacyImportPage() {
  const query = useQuery({
    queryKey: ['legacy-import', 'status'],
    queryFn: fetchLegacyStatus,
    refetchInterval: 1000,
  })
  if (query.isLoading) return <p className="text-sm">Cargando migración…</p>
  if (query.error || !query.data) {
    return (
      <p className="text-sm text-destructive">
        No se pudo cargar el estado de la migración.
      </p>
    )
  }
  const { configured, state, steps } = query.data
  const ready = state.status !== 'idle'
  const completed = state.status === 'completed'
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Migración de datos anteriores"
        description="Sección temporal para importar los datos de la instancia anterior. Se retirará después del corte."
      />
      <ConnectionPanel configured={configured} />
      <SnapshotPanel configured={configured} state={state} />
      <DiagnosePanel ready={ready} completed={completed} />
      {ready ? <ConflictsPanel /> : null}
      {ready ? (
        <StepsPanel steps={steps} disabled={false} completed={completed} />
      ) : null}
      {completed ? (
        <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm">
          Migración cerrada. Revisa el reporte en la respuesta del último paso
          antes de retirar esta sección.
        </p>
      ) : null}
    </div>
  )
}

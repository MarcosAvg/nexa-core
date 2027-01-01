import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  fetchLegacyConflicts,
  resolveLegacyConflicts,
  type LegacyConflict,
} from '../api/legacy-import-api'
import { ConflictRow } from './conflict-row'

function ConflictList({
  pending,
  resolving,
  onResolve,
}: {
  pending: LegacyConflict[]
  resolving: boolean
  onResolve: (ids: string[]) => void
}) {
  if (pending.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Sin conflictos pendientes.
      </p>
    )
  }
  return (
    <div className="flex max-h-96 flex-col gap-2 overflow-y-auto">
      {pending.map((conflict) => (
        <ConflictRow
          key={conflict.id}
          conflict={conflict}
          pending={resolving}
          onResolve={() => onResolve([conflict.id])}
        />
      ))}
    </div>
  )
}

export function ConflictsPanel() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['legacy-import', 'conflicts'],
    queryFn: fetchLegacyConflicts,
  })
  const resolve = useMutation({
    mutationFn: resolveLegacyConflicts,
    onSuccess: async (result) => {
      toast.success(`${result.updated} conflicto(s) actualizados`)
      await queryClient.invalidateQueries({
        queryKey: ['legacy-import', 'conflicts'],
      })
      await queryClient.invalidateQueries({
        queryKey: ['legacy-import', 'status'],
      })
    },
  })
  const pending = (query.data?.items ?? []).filter(
    (item) => item.status === 'pending',
  )
  if (query.isLoading) return <p className="text-sm">Cargando conflictos…</p>
  if (query.error) {
    return <p className="text-sm text-destructive">No se pudieron cargar.</p>
  }
  return (
    <section className="flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">
          Conflictos pendientes ({pending.length})
        </h2>
        {pending.length > 0 ? (
          <Button
            type="button"
            size="sm"
            disabled={resolve.isPending}
            onClick={() => resolve.mutate({ all: true, action: 'resolve' })}
          >
            Aplicar “No especificado” a todos
          </Button>
        ) : null}
      </div>
      <ConflictList
        pending={pending}
        resolving={resolve.isPending}
        onResolve={(ids) => resolve.mutate({ ids, action: 'resolve' })}
      />
    </section>
  )
}

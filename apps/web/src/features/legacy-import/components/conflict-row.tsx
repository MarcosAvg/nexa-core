import { Button } from '@/components/ui/button'
import type { LegacyConflict } from '../api/legacy-import-api'

function conflictWho(conflict: LegacyConflict): string {
  const context = conflict.context
  return [context.firstName, context.lastName].filter(Boolean).join(' ')
}

export function ConflictRow({
  conflict,
  pending,
  onResolve,
}: {
  conflict: LegacyConflict
  pending: boolean
  onResolve: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
      <div>
        <p className="font-medium">{conflictWho(conflict)}</p>
        <p className="text-xs text-muted-foreground">{conflict.message}</p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={onResolve}
      >
        Aplicar “No especificado”
      </Button>
    </div>
  )
}

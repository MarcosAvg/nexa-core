import { Skeleton } from '@/components/ui/skeleton'

/** Marcador de carga para listas y detalles. */
export function LoadingList({ rows = 3 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="flex flex-col gap-2"
    >
      <span className="sr-only">Cargando…</span>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-12 w-full" />
      ))}
    </div>
  )
}

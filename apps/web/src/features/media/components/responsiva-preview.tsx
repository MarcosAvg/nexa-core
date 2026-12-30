import { ErrorAlert } from '@/components/shared/error-alert'

export function ResponsivaPreview({
  url,
  error,
  pending,
}: {
  url: string | null
  error: unknown
  pending: boolean
}) {
  return (
    <div className="flex flex-col gap-2">
      {error ? <ErrorAlert error={error} /> : null}
      {pending && !url ? (
        <div className="flex min-h-[320px] items-center justify-center rounded-xl border border-dashed bg-muted/30 text-sm text-muted-foreground">
          Generando vista previa…
        </div>
      ) : null}
      {url ? (
        <iframe
          title="Vista previa de la responsiva"
          src={`${url}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
          className="h-[62svh] min-h-[320px] w-full rounded-xl border bg-card"
        />
      ) : null}
      {!url && !pending && !error ? (
        <div className="flex min-h-[320px] items-center justify-center rounded-xl border border-dashed bg-muted/30 text-sm text-muted-foreground">
          Selecciona una plantilla para ver la responsiva.
        </div>
      ) : null}
    </div>
  )
}

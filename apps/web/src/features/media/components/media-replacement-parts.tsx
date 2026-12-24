import { FormSection } from '@/components/shared/form-section'
import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { Button } from '@/components/ui/button'

export type MediaDestination = 'return' | 'retire'

function DestinationButton({
  action,
  current,
  title,
  hint,
  tone,
  onSelect,
}: {
  action: MediaDestination
  current: MediaDestination
  title: string
  hint: string
  tone: 'destructive' | 'success'
  onSelect: (value: MediaDestination) => void
}) {
  return (
    <Button
      type="button"
      variant={current === action ? tone : 'outline'}
      aria-pressed={current === action}
      className="h-auto min-h-16 flex-col gap-0.5 px-3 py-2 whitespace-normal"
      onClick={() => onSelect(action)}
    >
      <span className="text-xs font-bold">{title}</span>
      <span className="text-[10px] font-normal opacity-75">{hint}</span>
    </Button>
  )
}

export function ReplacementOldMediaSection({
  media,
  action,
  onActionChange,
}: {
  media: {
    id: string
    identifier: string | null
    mediaTypeName: string
    mediaTypeColor: string
  }
  action: MediaDestination
  onActionChange: (value: MediaDestination) => void
}) {
  return (
    <FormSection title="Medio a reponer">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 p-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Reponiendo</span>
          <span className="font-semibold">
            {media.identifier ?? 'Sin folio'}
          </span>
        </div>
        <MediaTypeLabel
          name={media.mediaTypeName}
          color={media.mediaTypeColor}
          variant="badge"
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Estado del medio anterior</span>
        <div className="grid grid-cols-2 gap-2">
          <DestinationButton
            action="retire"
            current={action}
            title="Baja definitiva"
            hint="Bloquear (robo/extravío)"
            tone="destructive"
            onSelect={onActionChange}
          />
          <DestinationButton
            action="return"
            current={action}
            title="Disponible"
            hint="Regresar a inventario"
            tone="success"
            onSelect={onActionChange}
          />
        </div>
      </div>
    </FormSection>
  )
}

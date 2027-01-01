import { FormSection } from '@/components/shared/form-section'
import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

export type MediaDestination = 'return' | 'retire'
export type ReplacementReason = 'damage' | 'loss'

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

export function ReplacementRequestFields({
  reason,
  onReasonChange,
  description,
  onDescriptionChange,
}: {
  reason: ReplacementReason | ''
  onReasonChange: (value: ReplacementReason | '') => void
  description: string
  onDescriptionChange: (value: string) => void
}) {
  return (
    <>
      <FormSection title="Motivo de la reposición">
        <Select
          id="replacement-request-reason"
          value={reason}
          onChange={(event) =>
            onReasonChange(
              event.target.value === 'damage' || event.target.value === 'loss'
                ? event.target.value
                : '',
            )
          }
        >
          <option value="">Selecciona una opción</option>
          <option value="damage">Daño</option>
          <option value="loss">Pérdida</option>
        </Select>
      </FormSection>
      <FormSection title="Observaciones (opcional)">
        <Textarea
          id="replacement-request-description"
          maxLength={2000}
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
        />
      </FormSection>
      <p className="text-xs text-muted-foreground">
        Quien atienda la solicitud elegirá el medio de reemplazo y el destino
        del medio anterior.
      </p>
    </>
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
  action?: MediaDestination
  onActionChange?: (value: MediaDestination) => void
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
      {action && onActionChange ? (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Estado del medio anterior</span>
          <div className="grid grid-cols-2 gap-2">
            <DestinationButton
              action="retire"
              current={action}
              title="Baja"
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
      ) : null}
    </FormSection>
  )
}

import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { Textarea } from '@/components/ui/textarea'
import type {
  TicketAssignableMedia,
  TicketDetail,
  TicketOptions,
} from '../schemas'

export type AssignmentMediaType = TicketOptions['mediaTypes'][number]
export type AssignmentMedia = TicketAssignableMedia

export function AssignmentHeader({
  ticket,
  mediaType,
}: {
  ticket: TicketDetail
  mediaType: AssignmentMediaType
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-muted-foreground">Persona objetivo</span>
        <span className="font-semibold">{ticket.targetName ?? 'Persona'}</span>
      </div>
      <div className="flex flex-col items-start gap-1 sm:items-end">
        <span className="text-xs text-muted-foreground">Tipo solicitado</span>
        <MediaTypeLabel
          name={mediaType.name}
          color={mediaType.color}
          variant="badge"
        />
      </div>
    </div>
  )
}

export function AssignmentNoteField({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="assignment-note" className="text-sm font-medium">
        Nota de resolución (opcional)
      </label>
      <Textarea
        id="assignment-note"
        maxLength={1000}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

import type { Personnel } from '@/features/personnel'
import type { TicketDetail } from '../schemas'

const MEDIA_ACTION_LABELS: Record<string, string> = {
  return: 'Devolver a disponibles',
  retire: 'Dar de baja definitiva',
}

function Headcount({ person }: { person: Personnel | null }) {
  if (!person) return null
  return (
    <p className="text-muted-foreground">
      Medios activos: {person.media.length}
    </p>
  )
}

export function TicketPersonImpact({
  ticket,
  person,
}: {
  ticket: TicketDetail
  person: Personnel | null
}) {
  if (ticket.type === 'block') {
    return (
      <div className="rounded-lg border bg-muted/40 p-3 text-xs">
        <Headcount person={person} />
        <p className="text-muted-foreground">
          La persona y sus medios activos pasarán a bloqueados.
        </p>
      </div>
    )
  }
  if (ticket.type === 'replacement') {
    return (
      <div className="rounded-lg border bg-muted/40 p-3 text-xs">
        <Headcount person={person} />
        <p className="text-muted-foreground">
          El medio anterior se sustituye por otro disponible del mismo tipo; la
          persona conserva su asignación activa.
        </p>
      </div>
    )
  }
  if (ticket.type === 'assignment') {
    return (
      <div className="rounded-lg border bg-muted/40 p-3 text-xs">
        <Headcount person={person} />
        <p className="text-muted-foreground">
          Se asignará un medio del tipo solicitado; puede ser una tarjeta
          adicional a las actuales de la persona.
        </p>
      </div>
    )
  }
  const requestedAction =
    typeof ticket.requestData.mediaAction === 'string'
      ? MEDIA_ACTION_LABELS[ticket.requestData.mediaAction]
      : undefined
  return (
    <div className="rounded-lg border bg-muted/40 p-3 text-xs">
      <p>
        <span className="text-muted-foreground">Destino de los medios:</span>{' '}
        {requestedAction ?? 'Se indicará al resolver'}
      </p>
      <Headcount person={person} />
      <p className="text-muted-foreground">
        Los medios activos se cerrarán según el destino seleccionado.
      </p>
    </div>
  )
}

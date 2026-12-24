import type { ReactNode } from 'react'

import type { Personnel } from '@/features/personnel'
import type { TicketDetail } from '../schemas'

const MEDIA_ACTION_LABELS: Record<string, string> = {
  return: 'Devolver a disponibles',
  retire: 'Dar de baja definitiva',
}

function ImpactBox({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-4 text-sm">
      {children}
    </div>
  )
}

function Headcount({ person }: { person: Personnel | null }) {
  if (!person) return null
  return (
    <p className="flex items-baseline justify-between gap-3">
      <span className="text-muted-foreground">Medios activos</span>
      <span className="font-semibold tabular-nums">{person.media.length}</span>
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
      <ImpactBox>
        <Headcount person={person} />
        <p className="text-muted-foreground">
          La persona y sus medios activos pasarán a bloqueados.
        </p>
      </ImpactBox>
    )
  }
  if (ticket.type === 'replacement') {
    return (
      <ImpactBox>
        <Headcount person={person} />
        <p className="text-muted-foreground">
          El medio anterior se sustituye por otro disponible del mismo tipo; la
          persona conserva su asignación activa.
        </p>
      </ImpactBox>
    )
  }
  if (ticket.type === 'assignment') {
    return (
      <ImpactBox>
        <Headcount person={person} />
        <p className="text-muted-foreground">
          Se asignará un medio del tipo solicitado; puede ser una tarjeta
          adicional a las actuales de la persona.
        </p>
      </ImpactBox>
    )
  }
  const requestedAction =
    typeof ticket.requestData.mediaAction === 'string'
      ? MEDIA_ACTION_LABELS[ticket.requestData.mediaAction]
      : undefined
  return (
    <ImpactBox>
      <p className="flex flex-col gap-0.5">
        <span className="text-xs text-muted-foreground">
          Destino de los medios
        </span>
        <span className="font-medium">
          {requestedAction ?? 'Se indicará al resolver'}
        </span>
      </p>
      <Headcount person={person} />
      <p className="text-muted-foreground">
        Los medios activos se cerrarán según el destino seleccionado.
      </p>
    </ImpactBox>
  )
}

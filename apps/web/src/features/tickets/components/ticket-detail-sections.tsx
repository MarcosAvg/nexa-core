import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'

import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { useAuth } from '@/features/auth'
import { useDetailPanel } from '@/lib/detail-panel'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  formatDateTime,
  ticketStatusLabels,
  ticketTypeLabels,
} from '../domain/labels'
import { ticketOutcomeLabel } from '../domain/ticket-rules'
import { ticketStatusTone } from '../domain/tone'
import { ticketSearchSchema, type Ticket } from '../schemas'

const emptySearch = ticketSearchSchema.parse({})
const TARGET_LINK_CLASS =
  'rounded-sm text-left underline underline-offset-2 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'

export function TicketDetailHeader({
  ticket,
  actions,
}: {
  ticket: Ticket
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3">
      <Link
        to="/tiquets"
        search={emptySearch}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Volver a tiquets
      </Link>
      <PageHeader
        title={`Tiquet · ${ticketTypeLabels[ticket.type] ?? ticket.type}`}
        description={`Actualizado ${formatDateTime(ticket.updatedAt)}`}
        actions={
          actions ? <div className="hidden lg:block">{actions}</div> : undefined
        }
      >
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <StatusBadge tone={ticketStatusTone(ticket.status)}>
            {ticketStatusLabels[ticket.status] ?? ticket.status}
          </StatusBadge>
        </div>
      </PageHeader>
    </div>
  )
}

function InfoField({
  label,
  children,
  className,
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words whitespace-pre-wrap">
        {children}
      </dd>
    </div>
  )
}

function TicketTargetField({ ticket }: { ticket: Ticket }) {
  const { can } = useAuth()
  const { openPerson, openMedia } = useDetailPanel()
  const personId = ticket.targetPersonId
  if (personId) {
    const label = ticket.targetName ?? personId
    return (
      <InfoField label="Persona objetivo">
        {can('personnel.view') ? (
          <button
            type="button"
            className={TARGET_LINK_CLASS}
            onClick={() => openPerson(personId)}
          >
            {label}
          </button>
        ) : (
          label
        )}
      </InfoField>
    )
  }
  const mediaId = ticket.targetMediaId
  if (mediaId) {
    const label = ticket.targetName ?? mediaId
    return (
      <InfoField label="Medio objetivo">
        {can('media.view') ? (
          <button
            type="button"
            className={TARGET_LINK_CLASS}
            onClick={() => openMedia(mediaId)}
          >
            {label}
          </button>
        ) : (
          label
        )}
      </InfoField>
    )
  }
  if (ticket.type === 'creation') {
    return <InfoField label="Destino">Nuevo registro</InfoField>
  }
  return null
}

function OutcomeFields({ ticket }: { ticket: Ticket }) {
  const hasOutcome = Boolean(
    ticket.resolutionOutcome || ticket.pauseReason || ticket.rejectionReason,
  )
  if (!hasOutcome) return null
  return (
    <>
      {ticket.resolutionOutcome ? (
        <InfoField label="Resultado">
          {ticketOutcomeLabel(ticket.resolutionOutcome)}
        </InfoField>
      ) : null}
      {ticket.pauseReason ? (
        <InfoField label="Motivo de pausa" className="sm:col-span-2">
          {ticket.pauseReason}
        </InfoField>
      ) : null}
      {ticket.rejectionReason ? (
        <InfoField label="Motivo de rechazo" className="sm:col-span-2">
          {ticket.rejectionReason}
        </InfoField>
      ) : null}
    </>
  )
}

export function TicketInfoCard({ ticket }: { ticket: Ticket }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Ficha del tiquet</CardTitle>
        <CardDescription>Participantes, destino y cierre.</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <InfoField label="Solicitante">{ticket.requesterName}</InfoField>
          {ticket.attendingByName ? (
            <InfoField label="En atención por">
              {ticket.attendingByName}
            </InfoField>
          ) : null}
          <InfoField label="Creado">
            {formatDateTime(ticket.createdAt)}
          </InfoField>
          <TicketTargetField ticket={ticket} />
          <OutcomeFields ticket={ticket} />
        </dl>
      </CardContent>
    </Card>
  )
}

import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'

import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { useAuth } from '@/features/auth'
import { mediaSearchSchema } from '@/features/media'
import { personnelSearchSchema } from '@/features/personnel'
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
import {
  requestDataEntries,
  resolutionDataEntries,
} from '../domain/ticket-data'
import { ticketOutcomeLabel } from '../domain/ticket-rules'
import { ticketStatusTone } from '../domain/tone'
import { ticketSearchSchema, type Ticket } from '../schemas'
import { TicketDataBlock } from './ticket-data-block'

const emptySearch = ticketSearchSchema.parse({})
const emptyMediaSearch = mediaSearchSchema.parse({})
const emptyPersonnelSearch = personnelSearchSchema.parse({})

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

function TicketTargetFields({ ticket }: { ticket: Ticket }) {
  const { can } = useAuth()
  const personId = ticket.targetPersonId
  if (personId) {
    const label = ticket.targetName ?? personId
    return (
      <p>
        <span className="text-muted-foreground">Persona objetivo:</span>{' '}
        {can('personnel.view') ? (
          <Link
            to="/personal"
            search={{ ...emptyPersonnelSearch, detailId: personId }}
            className="underline underline-offset-2"
          >
            {label}
          </Link>
        ) : (
          label
        )}
      </p>
    )
  }
  const mediaId = ticket.targetMediaId
  if (mediaId) {
    const label = ticket.targetName ?? mediaId
    return (
      <p>
        <span className="text-muted-foreground">Medio objetivo:</span>{' '}
        {can('media.view') ? (
          <Link
            to="/medios"
            search={{ ...emptyMediaSearch, detailId: mediaId }}
            className="underline underline-offset-2"
          >
            {label}
          </Link>
        ) : (
          label
        )}
      </p>
    )
  }
  if (ticket.type === 'creation') {
    return (
      <p>
        <span className="text-muted-foreground">Destino:</span> Nuevo registro
      </p>
    )
  }
  return null
}

function TicketIdentityFields({ ticket }: { ticket: Ticket }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">Estado:</span>
        <StatusBadge tone={ticketStatusTone(ticket.status)}>
          {ticketStatusLabels[ticket.status] ?? ticket.status}
        </StatusBadge>
      </div>
      <p>
        <span className="text-muted-foreground">Tipo:</span>{' '}
        {ticketTypeLabels[ticket.type] ?? ticket.type}
      </p>
      <p>
        <span className="text-muted-foreground">Creado:</span>{' '}
        {formatDateTime(ticket.createdAt)}
      </p>
      <p>
        <span className="text-muted-foreground">Solicitante:</span>{' '}
        {ticket.requesterName}
      </p>
      {ticket.attendingByName ? (
        <p>
          <span className="text-muted-foreground">En atención por:</span>{' '}
          {ticket.attendingByName}
        </p>
      ) : null}
      <TicketTargetFields ticket={ticket} />
      {ticket.description ? (
        <p className="whitespace-pre-wrap sm:col-span-2">
          <span className="text-muted-foreground">Descripción:</span>{' '}
          {ticket.description}
        </p>
      ) : null}
    </>
  )
}

function TicketOutcomeFields({ ticket }: { ticket: Ticket }) {
  return (
    <>
      {ticket.resolutionOutcome ? (
        <p>
          <span className="text-muted-foreground">Resultado:</span>{' '}
          {ticketOutcomeLabel(ticket.resolutionOutcome)}
        </p>
      ) : null}
      {ticket.pauseReason ? (
        <p>
          <span className="text-muted-foreground">Motivo de pausa:</span>{' '}
          {ticket.pauseReason}
        </p>
      ) : null}
      {ticket.rejectionReason ? (
        <p>
          <span className="text-muted-foreground">Motivo de rechazo:</span>{' '}
          {ticket.rejectionReason}
        </p>
      ) : null}
      <TicketDataBlock
        title="Datos solicitados"
        entries={requestDataEntries(ticket.type, ticket.requestData)}
      />
      <TicketDataBlock
        title="Datos de resolución"
        entries={resolutionDataEntries(ticket.resolutionData)}
      />
    </>
  )
}

export function TicketInfoCard({ ticket }: { ticket: Ticket }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Detalle del tiquet</CardTitle>
        <CardDescription>
          Motivo, destino y resultado registrado.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <div className="grid gap-2 sm:grid-cols-2">
          <TicketIdentityFields ticket={ticket} />
          <TicketOutcomeFields ticket={ticket} />
        </div>
      </CardContent>
    </Card>
  )
}

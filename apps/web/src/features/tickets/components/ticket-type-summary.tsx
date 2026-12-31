import { useQuery } from '@tanstack/react-query'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/features/auth'
import { fetchPersonAccessOptions } from '@/features/personnel'
import { personnelKeys, ticketsKeys } from '@/lib/query-keys'
import { fetchTicketResolveContext } from '../api/tickets-api'
import {
  requestDataEntries,
  resolutionDataEntries,
  type TicketDataLabels,
} from '../domain/ticket-data'
import { ticketRequiredCapability } from '../domain/ticket-rules'
import { useTicketPersonnelOptions } from '../hooks/use-ticket-personnel-options'
import type { TicketDetail } from '../schemas'
import { TicketAccessRequestSummary } from './ticket-access-request'
import { TicketAccessSummary } from './ticket-access-summary'
import { TicketChangesSummary } from './ticket-changes-summary'
import { TicketCreationDuplicateReview } from './ticket-creation-duplicates'
import { TicketDataBlock } from './ticket-data-block'
import { TicketPersonImpact } from './ticket-person-impact'
import { TicketResolutionSummary } from './ticket-resolution-summary'

const SUMMARY_COPY: Record<string, { title: string; description: string }> = {
  creation: {
    title: 'Alta solicitada',
    description: 'Datos capturados en la solicitud de alta.',
  },
  modification: {
    title: 'Modificación solicitada',
    description: 'Diferencias entre los datos actuales y lo solicitado.',
  },
  termination: {
    title: 'Baja solicitada',
    description: 'Efecto de la baja sobre la persona y sus medios.',
  },
  block: {
    title: 'Bloqueo solicitado',
    description: 'Efecto del bloqueo sobre la persona y sus medios.',
  },
  failure_report: {
    title: 'Reporte de falla',
    description: 'Detalle del medio y la falla reportada.',
  },
  replacement: {
    title: 'Reposición solicitada',
    description: 'Medio a reponer y motivo de la reposición.',
  },
  assignment: {
    title: 'Asignación de medio solicitada',
    description: 'Tipo de medio solicitado y medios actuales de la persona.',
  },
}

function useSummaryQueries(ticket: TicketDetail) {
  const { can } = useAuth()
  const canOptions = can('tickets.create') || can('tickets.attend')
  const options = useTicketPersonnelOptions(canOptions)
  const canAttend =
    can('tickets.attend') && can(ticketRequiredCapability(ticket.type))
  const isPersonTarget = [
    'modification',
    'block',
    'termination',
    'replacement',
    'assignment',
  ].includes(ticket.type)
  const person = useQuery({
    queryKey: ticketsKeys.resolveContext(ticket.id),
    queryFn: () => fetchTicketResolveContext(ticket.id),
    enabled: canAttend && isPersonTarget,
  })
  const hasAccess =
    (ticket.type === 'modification' || ticket.type === 'creation') &&
    'access' in ticket.requestData
  const hasAccessOptions = hasAccess || 'access' in ticket.resolutionData
  const canAccessOptions = can('personnel.view') || canOptions
  const accessOptions = useQuery({
    queryKey: personnelKeys.accessOptions,
    queryFn: fetchPersonAccessOptions,
    enabled: hasAccessOptions && canAccessOptions,
  })
  const labels: TicketDataLabels = {
    units: options.units,
    nodes: options.nodes,
    schedules: options.schedules,
    accounts: options.accounts,
    media: options.media,
    mediaTypes: options.mediaTypes,
    access: accessOptions.data,
  }
  return {
    hasAccess,
    accessOptions,
    labels,
    person: person.data ?? null,
    personLoading: person.isLoading,
  }
}

type SummaryQueries = ReturnType<typeof useSummaryQueries>

function ModificationSummary({
  ticket,
  queries,
}: {
  ticket: TicketDetail
  queries: SummaryQueries
}) {
  const hasBaseFields = Object.keys(ticket.requestData).some(
    (key) => key !== 'access',
  )
  if (queries.hasAccess && !hasBaseFields) {
    return (
      <TicketAccessSummary
        ticket={ticket}
        person={queries.person}
        options={queries.accessOptions.data}
        loading={queries.personLoading || queries.accessOptions.isLoading}
      />
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <TicketChangesSummary
        ticket={ticket}
        person={queries.person}
        labels={queries.labels}
        loading={queries.personLoading}
      />
      {queries.hasAccess ? (
        <TicketAccessSummary
          ticket={ticket}
          person={queries.person}
          options={queries.accessOptions.data}
          loading={queries.personLoading || queries.accessOptions.isLoading}
        />
      ) : null}
    </div>
  )
}

const ACTIVE_STATUSES = ['open', 'in_progress', 'paused']

function requestText(
  requestData: Record<string, unknown>,
  key: string,
): string {
  return typeof requestData[key] === 'string' ? requestData[key] : ''
}

function CreationSummary({
  ticket,
  queries,
}: {
  ticket: TicketDetail
  queries: SummaryQueries
}) {
  const data = { ...ticket.requestData }
  delete data.access
  return (
    <div className="flex flex-col gap-4">
      <TicketDataBlock
        title="Datos solicitados"
        entries={requestDataEntries(ticket.type, data, queries.labels)}
      />
      {queries.hasAccess ? (
        <TicketAccessRequestSummary
          access={ticket.requestData.access}
          options={queries.accessOptions.data}
          loading={queries.accessOptions.isLoading}
        />
      ) : null}
      {ACTIVE_STATUSES.includes(ticket.status) ? (
        <TicketCreationDuplicateReview
          firstName={requestText(ticket.requestData, 'firstName')}
          lastName={requestText(ticket.requestData, 'lastName')}
          units={queries.labels.units ?? []}
          nodes={queries.labels.nodes ?? []}
          label="Revisión de duplicados"
        />
      ) : null}
    </div>
  )
}

function SummaryBody({
  ticket,
  queries,
}: {
  ticket: TicketDetail
  queries: SummaryQueries
}) {
  switch (ticket.type) {
    case 'creation':
      return <CreationSummary ticket={ticket} queries={queries} />
    case 'modification':
      return <ModificationSummary ticket={ticket} queries={queries} />
    case 'block':
    case 'termination':
    case 'assignment':
      return (
        <div className="flex flex-col gap-3">
          {ticket.type === 'assignment' ? (
            <TicketDataBlock
              title="Medio solicitado"
              entries={requestDataEntries(
                ticket.type,
                ticket.requestData,
                queries.labels,
              )}
            />
          ) : null}
          <TicketPersonImpact ticket={ticket} person={queries.person} />
        </div>
      )
    case 'replacement':
      return (
        <div className="flex flex-col gap-3">
          <TicketDataBlock
            title="Reposición solicitada"
            entries={requestDataEntries(
              ticket.type,
              ticket.requestData,
              queries.labels,
            )}
          />
          <TicketPersonImpact ticket={ticket} person={queries.person} />
        </div>
      )
    case 'failure_report':
      return ticket.description ? null : (
        <p className="text-sm text-muted-foreground">
          Este reporte no incluye descripción adicional.
        </p>
      )
    default:
      return null
  }
}

function DescriptionField({ ticket }: { ticket: TicketDetail }) {
  if (!ticket.description) return null
  const label =
    ticket.type === 'failure_report'
      ? 'Descripción del reporte'
      : 'Descripción de la solicitud'
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="whitespace-pre-wrap text-sm font-medium">
        {ticket.description}
      </p>
    </div>
  )
}

export function TicketTypeSummary({ ticket }: { ticket: TicketDetail }) {
  const queries = useSummaryQueries(ticket)
  const copy = SUMMARY_COPY[ticket.type] ?? {
    title: 'Resumen del tiquet',
    description: 'Datos de la solicitud.',
  }
  const resolutionData = { ...ticket.resolutionData }
  const resolvedAccess = resolutionData.access
  delete resolutionData.access
  const resolutionEntries = resolutionDataEntries(
    resolutionData,
    queries.labels,
  )
  const unassignedMediaTypes = Array.isArray(
    resolutionData.unassignedMediaTypes,
  )
    ? resolutionData.unassignedMediaTypes.filter(
        (id): id is string => typeof id === 'string',
      )
    : []
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{copy.title}</CardTitle>
          <CardDescription>{copy.description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          <DescriptionField ticket={ticket} />
          <SummaryBody ticket={ticket} queries={queries} />
        </CardContent>
      </Card>
      <TicketResolutionSummary
        entries={resolutionEntries}
        access={resolvedAccess}
        options={queries.accessOptions.data}
        loading={queries.accessOptions.isLoading}
        unassignedMediaTypes={unassignedMediaTypes}
        mediaTypes={queries.accessOptions.data?.mediaTypes ?? []}
      />
    </>
  )
}

import { useQuery } from '@tanstack/react-query'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormSection } from '@/components/shared/form-section'
import { fetchPersonAccessOptions, type Personnel } from '@/features/personnel'
import { personnelKeys } from '@/lib/query-keys'
import { requestedTicketAccess } from '../domain/ticket-access-request'
import type { TicketDetail } from '../schemas'
import { TicketAccessSummary } from './ticket-access-summary'

export function ModificationAccessSummary({
  ticket,
  person,
}: {
  ticket: TicketDetail
  person: Personnel
}) {
  const requested = requestedTicketAccess(ticket.requestData)
  const query = useQuery({
    queryKey: personnelKeys.accessOptions,
    queryFn: fetchPersonAccessOptions,
    enabled: requested !== null,
  })
  if (!requested) return null
  return (
    <FormSection title="Accesos solicitados" className="gap-3 p-3">
      {query.error ? (
        <ErrorAlert error={query.error} />
      ) : (
        <TicketAccessSummary
          ticket={ticket}
          person={person}
          options={query.data}
          loading={query.isLoading}
        />
      )}
    </FormSection>
  )
}

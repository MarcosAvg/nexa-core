import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { PersonAccessOptions } from '@/features/personnel'
import type { TicketDataEntry } from '../domain/ticket-data'
import { TicketAccessRequestSummary } from './ticket-access-request'
import { TicketDataBlock } from './ticket-data-block'

export function TicketResolutionSummary({
  entries,
  access,
  options,
  loading,
}: {
  entries: TicketDataEntry[]
  access: unknown
  options?: PersonAccessOptions
  loading: boolean
}) {
  if (entries.length === 0 && access === undefined) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle>Resolución registrada</CardTitle>
        <CardDescription>
          Resultado y datos guardados al cerrar el tiquet.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {entries.length > 0 ? (
          <TicketDataBlock title="Datos de resolución" entries={entries} />
        ) : null}
        {access !== undefined ? (
          <TicketAccessRequestSummary
            access={access}
            options={options}
            loading={loading}
            title="Accesos aplicados"
          />
        ) : null}
      </CardContent>
    </Card>
  )
}

import { MediaTypeLabel } from '@/components/shared/media-type-label'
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

type MediaTypeLabelOption = { id: string; name: string; color: string }

function UnassignedMediaWarning({
  ids,
  mediaTypes,
}: {
  ids: string[]
  mediaTypes: MediaTypeLabelOption[]
}) {
  if (ids.length === 0) return null
  const byId = new Map(mediaTypes.map((type) => [type.id, type]))
  return (
    <div
      role="status"
      className="flex flex-col gap-2 rounded-lg border border-warning/30 bg-warning-soft p-3 text-xs text-warning-foreground"
    >
      <p className="font-semibold">Pisos sin medio de acceso asignado</p>
      <div className="flex flex-wrap gap-1.5">
        {ids.map((id) => {
          const type = byId.get(id)
          return (
            <MediaTypeLabel
              key={id}
              name={type?.name ?? 'Tipo no disponible'}
              color={type?.color}
              variant="badge"
            />
          )
        })}
      </div>
      <p className="opacity-90">
        Los pisos de estos tipos quedaron sin medio asignado.
      </p>
    </div>
  )
}

export function TicketResolutionSummary({
  entries,
  access,
  options,
  loading,
  unassignedMediaTypes,
  mediaTypes = [],
}: {
  entries: TicketDataEntry[]
  access: unknown
  options?: PersonAccessOptions
  loading: boolean
  unassignedMediaTypes: string[]
  mediaTypes?: MediaTypeLabelOption[]
}) {
  const empty =
    entries.length === 0 &&
    access === undefined &&
    unassignedMediaTypes.length === 0
  if (empty) return null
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
        <UnassignedMediaWarning
          ids={unassignedMediaTypes}
          mediaTypes={mediaTypes}
        />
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

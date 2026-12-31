import { MediaTypeLabel } from '@/components/shared/media-type-label'
import {
  personAccessPayloadSchema,
  type PersonAccessOptions,
} from '@/features/personnel'
import { requestDataEntries } from '../domain/ticket-data'
import {
  buildRequestedAccessGroups,
  type RequestedAccessGroup,
} from '../domain/ticket-access-request'
import { TicketDataBlock } from './ticket-data-block'

function FloorChips({ group }: { group: RequestedAccessGroup }) {
  if (group.media.length === 0) return null
  return (
    <div className="flex flex-col gap-1.5">
      {group.media.map((media) => (
        <div
          key={media.mediaTypeId}
          className="flex flex-wrap items-center gap-1.5"
        >
          <MediaTypeLabel
            name={media.mediaTypeName}
            color={media.color}
            variant="badge"
          />
          {media.floors.map((floor) => (
            <span
              key={floor.id}
              className="rounded-full border bg-card px-2 py-0.5 text-xs"
            >
              {floor.name}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

function SpecialChips({ group }: { group: RequestedAccessGroup }) {
  if (group.specials.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">
        Accesos especiales
      </span>
      {group.specials.map((special) => (
        <span
          key={special.id}
          className="rounded-full border bg-card px-2 py-0.5 text-xs"
        >
          {special.name}
        </span>
      ))}
    </div>
  )
}

function AccessGroupCard({ group }: { group: RequestedAccessGroup }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border/70 bg-muted/40 p-3">
      <h3 className="text-sm font-semibold">{group.buildingName}</h3>
      <FloorChips group={group} />
      <SpecialChips group={group} />
    </section>
  )
}

export function TicketAccessRequestSummary({
  access,
  options,
  loading = false,
  title = 'Accesos solicitados',
}: {
  access: unknown
  options?: PersonAccessOptions
  loading?: boolean
  title?: string
}) {
  if (loading) {
    return <p className="text-sm text-muted-foreground">Cargando accesos…</p>
  }
  const parsed = personAccessPayloadSchema.safeParse(access)
  if (!parsed.success || !options) {
    return (
      <TicketDataBlock
        title={title}
        entries={requestDataEntries(
          'creation',
          { access },
          { access: options },
        )}
      />
    )
  }
  const groups = buildRequestedAccessGroups(parsed.data, options)
  if (groups.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Sin accesos solicitados.</p>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold text-muted-foreground">{title}</p>
      {groups.map((group) => (
        <AccessGroupCard
          key={group.buildingId ?? group.buildingName}
          group={group}
        />
      ))}
    </div>
  )
}

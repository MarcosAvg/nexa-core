import type { PendingDeliveryPerson } from '../schemas'
import { PendingDeliveryPersonHeader } from './pending-delivery-person-header'
import { DeliveryRow } from './pending-delivery-row'

export function PendingDeliveryPersonCard({
  person,
  onOpenPerson,
  onOpenMedia,
}: {
  person: PendingDeliveryPerson
  onOpenPerson?: (personId: string) => void
  onOpenMedia?: (mediaId: string) => void
}) {
  return (
    <article className="overflow-hidden rounded-xl border bg-card">
      <PendingDeliveryPersonHeader
        person={person}
        onOpenPerson={onOpenPerson}
      />
      {person.deliveries.length > 0 ? (
        <section>
          <h3 className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Medios pendientes ({person.pendingCount})
          </h3>
          <ul className="flex flex-col divide-y border-t">
            {person.deliveries.map((item) => (
              <DeliveryRow
                key={item.assignmentId}
                item={item}
                onOpenMedia={onOpenMedia}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  )
}

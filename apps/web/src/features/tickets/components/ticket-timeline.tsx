import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { formatDateTime } from '../domain/labels'
import {
  formatDuration,
  timelineActionLabel,
  timelineDurations,
  timelineEventDetail,
} from '../domain/timeline'
import type { TicketDetail } from '../schemas'

function DurationSummary({ ticket }: { ticket: TicketDetail }) {
  const durations = timelineDurations(ticket.timeline)
  const items = [
    { label: 'Abierto', seconds: durations.openSeconds },
    { label: 'En atención', seconds: durations.attentionSeconds },
    { label: 'Pausado', seconds: durations.pausedSeconds },
  ]
  return (
    <dl className="grid grid-cols-3 gap-2 rounded-lg border bg-muted/30 p-3">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="text-sm font-semibold tabular-nums">
            {formatDuration(item.seconds)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function TicketTimeline({ ticket }: { ticket: TicketDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Línea de tiempo</CardTitle>
        <CardDescription>
          Movimientos registrados y tiempo del tiquet.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <DurationSummary ticket={ticket} />
        {ticket.timeline.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sin eventos registrados.
          </p>
        ) : (
          <ol className="flex flex-col gap-4 text-sm">
            {ticket.timeline.map((event) => {
              const detail = timelineEventDetail(event)
              return (
                <li
                  key={event.id}
                  className="relative border-l-2 border-border pl-4"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 left-0 size-2 -translate-x-1/2 rounded-full bg-primary"
                  />
                  <p className="font-medium">
                    {timelineActionLabel(event.action)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(event.createdAt)} · {event.actorName}
                  </p>
                  {detail ? (
                    <p className="mt-1 text-xs whitespace-pre-wrap text-muted-foreground">
                      {detail}
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}

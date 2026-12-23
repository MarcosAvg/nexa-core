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
  return (
    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
      <span>Abierto: {formatDuration(durations.openSeconds)}</span>
      <span>En atención: {formatDuration(durations.attentionSeconds)}</span>
      <span>Pausado: {formatDuration(durations.pausedSeconds)}</span>
    </div>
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
      <CardContent className="flex flex-col gap-3">
        <DurationSummary ticket={ticket} />
        {ticket.timeline.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sin eventos registrados.
          </p>
        ) : (
          <ol className="flex flex-col gap-2 text-sm">
            {ticket.timeline.map((event) => {
              const detail = timelineEventDetail(event)
              return (
                <li
                  key={event.id}
                  className="flex flex-col gap-0.5 border-l-2 border-muted pl-3"
                >
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(event.createdAt)} · {event.actorName}
                  </span>
                  <span className="font-medium">
                    {timelineActionLabel(event.action)}
                  </span>
                  {detail ? (
                    <span className="whitespace-pre-wrap text-xs text-muted-foreground">
                      {detail}
                    </span>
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

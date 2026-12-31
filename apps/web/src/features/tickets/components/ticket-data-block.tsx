import { useAuth } from '@/features/auth'
import { useDetailPanel } from '@/lib/detail-panel'
import type { TicketDataEntry } from '../domain/ticket-data'

const LINK_CLASS =
  'rounded-sm text-left underline underline-offset-2 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'

function EntryValue({ entry }: { entry: TicketDataEntry }) {
  const { can } = useAuth()
  const { openPerson, openMedia } = useDetailPanel()
  const link = entry.link
  if (link?.kind === 'person' && can('personnel.view')) {
    return (
      <button
        type="button"
        className={LINK_CLASS}
        onClick={() => openPerson(link.id)}
      >
        {entry.value}
      </button>
    )
  }
  if (link?.kind === 'media' && can('media.view')) {
    return (
      <button
        type="button"
        className={LINK_CLASS}
        onClick={() => openMedia(link.id)}
      >
        {entry.value}
      </button>
    )
  }
  return <span>{entry.value}</span>
}

export function TicketDataBlock({
  title,
  entries,
}: {
  title: string
  entries: TicketDataEntry[]
}) {
  if (entries.length === 0) return null
  return (
    <div className="sm:col-span-2">
      <p className="mb-2 text-xs font-semibold text-muted-foreground">
        {title}
      </p>
      <dl className="grid gap-x-6 gap-y-3 rounded-lg border border-border/70 bg-muted/40 p-4 text-sm sm:grid-cols-2">
        {entries.map((entry) => (
          <div
            key={`${entry.label}-${entry.value}`}
            className="flex min-w-0 flex-col gap-0.5"
          >
            <dt className="text-xs text-muted-foreground">{entry.label}</dt>
            <dd className="font-medium break-words whitespace-pre-wrap">
              <EntryValue entry={entry} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

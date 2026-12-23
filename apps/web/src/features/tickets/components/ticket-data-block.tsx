import { Link } from '@tanstack/react-router'

import { useAuth } from '@/features/auth'
import { mediaSearchSchema } from '@/features/media'
import { personnelSearchSchema } from '@/features/personnel'
import type { TicketDataEntry } from '../domain/ticket-data'

const emptyMediaSearch = mediaSearchSchema.parse({})
const emptyPersonnelSearch = personnelSearchSchema.parse({})

function EntryValue({ entry }: { entry: TicketDataEntry }) {
  const { can } = useAuth()
  if (entry.link?.kind === 'person' && can('personnel.view')) {
    return (
      <Link
        to="/personal"
        search={{ ...emptyPersonnelSearch, detailId: entry.link.id }}
        className="underline underline-offset-2"
      >
        {entry.value}
      </Link>
    )
  }
  if (entry.link?.kind === 'media' && can('media.view')) {
    return (
      <Link
        to="/medios"
        search={{ ...emptyMediaSearch, detailId: entry.link.id }}
        className="underline underline-offset-2"
      >
        {entry.value}
      </Link>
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
      <p className="mb-1 text-xs text-muted-foreground">{title}</p>
      <dl className="grid gap-x-3 gap-y-1 rounded-lg border bg-muted/40 p-3 text-xs sm:grid-cols-2">
        {entries.map((entry) => (
          <div key={`${entry.label}-${entry.value}`} className="flex flex-col">
            <dt className="text-muted-foreground">{entry.label}</dt>
            <dd className="break-words whitespace-pre-wrap">
              <EntryValue entry={entry} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

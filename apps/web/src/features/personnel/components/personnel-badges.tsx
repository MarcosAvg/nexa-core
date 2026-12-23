import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { StatusBadge } from '@/components/shared/status-badge'
import { Badge } from '@/components/ui/badge'
import { getMediaColor } from '@/lib/media-colors'
import { cn } from '@/lib/utils'
import {
  accessSituationLabels,
  administrativeStatusLabels,
} from '../domain/labels'
import { accessSituationTone, personnelStatusTone } from '../domain/tone'
import type { Personnel } from '../schemas'

export function PersonnelMediaSummary({ person }: { person: Personnel }) {
  if (person.media.length === 0) {
    return <span className="text-xs text-muted-foreground">Sin medios</span>
  }
  return (
    <div className="flex flex-wrap gap-1">
      {person.media.map((item, index) => (
        <Badge
          key={`${item.mediaTypeName}-${index}`}
          variant="outline"
          className={cn(getMediaColor(item.mediaTypeColor).soft)}
        >
          <MediaTypeLabel
            name={item.mediaTypeName}
            color={item.mediaTypeColor}
          />
        </Badge>
      ))}
    </div>
  )
}

export function PersonnelBadges({ person }: { person: Personnel }) {
  return (
    <div className="flex flex-wrap gap-1">
      <StatusBadge tone={personnelStatusTone(person.administrativeStatus)}>
        {administrativeStatusLabels[person.administrativeStatus] ??
          person.administrativeStatus}
      </StatusBadge>
      <StatusBadge tone={accessSituationTone(person.accessSituation)}>
        {accessSituationLabels[person.accessSituation] ??
          person.accessSituation}
      </StatusBadge>
      {person.inProcess ? (
        <StatusBadge tone="info">En proceso</StatusBadge>
      ) : null}
    </div>
  )
}

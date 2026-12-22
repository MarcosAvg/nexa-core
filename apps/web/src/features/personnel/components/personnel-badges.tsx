import { StatusBadge } from '@/components/shared/status-badge'
import {
  accessSituationLabels,
  administrativeStatusLabels,
} from '../domain/labels'
import { accessSituationTone, personnelStatusTone } from '../domain/tone'
import type { Personnel } from '../schemas'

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

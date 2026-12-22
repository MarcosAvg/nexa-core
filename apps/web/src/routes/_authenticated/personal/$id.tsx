import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { PersonMediaPanel } from '@/features/media'
import { PersonnelDetailPage } from '@/features/personnel'

export const Route = createFileRoute('/_authenticated/personal/$id')({
  component: PersonalDetailRoute,
})

function PersonalDetailRoute() {
  const { id } = Route.useParams()
  return (
    <RequireCapability capability="personnel.view">
      <PersonnelDetailPage
        id={id}
        renderMediaSection={(person, media, nodes) => (
          <PersonMediaPanel person={person} media={media} nodes={nodes} />
        )}
      />
    </RequireCapability>
  )
}

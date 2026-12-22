import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { MediaDetailPage } from '@/features/media'

export const Route = createFileRoute('/_authenticated/medios/$id')({
  component: MedioDetailRoute,
})

function MedioDetailRoute() {
  const { id } = Route.useParams()
  return (
    <RequireCapability capability="media.view">
      <MediaDetailPage id={id} />
    </RequireCapability>
  )
}

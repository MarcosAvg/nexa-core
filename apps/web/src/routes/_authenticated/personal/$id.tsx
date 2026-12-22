import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { PersonnelDetailPage } from '@/features/personnel'

export const Route = createFileRoute('/_authenticated/personal/$id')({
  component: PersonalDetailRoute,
})

function PersonalDetailRoute() {
  const { id } = Route.useParams()
  return (
    <RequireCapability capability="personnel.view">
      <PersonnelDetailPage id={id} />
    </RequireCapability>
  )
}

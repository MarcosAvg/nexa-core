import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { PersonnelPage, personnelSearchSchema } from '@/features/personnel'

export const Route = createFileRoute('/_authenticated/personal/')({
  validateSearch: (search) => personnelSearchSchema.parse(search),
  component: PersonalPage,
})

function PersonalPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <RequireCapability capability="personnel.view">
      <PersonnelPage
        query={search}
        onUpdate={(patch) => {
          void navigate({
            search: (prev) => ({ ...prev, ...patch }),
            replace: true,
          })
        }}
      />
    </RequireCapability>
  )
}

import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { DirectoryPage, directorySearchSchema } from '@/features/directory'
import { useDetailPanel } from '@/lib/detail-panel'

export const Route = createFileRoute('/_authenticated/directorio/')({
  validateSearch: (search) => directorySearchSchema.parse(search),
  component: DirectorioPage,
})

function DirectorioPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const { openPerson } = useDetailPanel()
  return (
    <RequireCapability capability="personnel.view">
      <DirectoryPage
        query={search}
        onUpdate={(patch) => {
          void navigate({
            search: (prev) => ({ ...prev, ...patch }),
            replace: true,
          })
        }}
        onOpenPerson={openPerson}
      />
    </RequireCapability>
  )
}

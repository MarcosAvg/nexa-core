import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { PersonMediaPanel } from '@/features/media'
import {
  PersonnelDetailPage,
  PersonnelPage,
  personnelSearchSchema,
} from '@/features/personnel'

export const Route = createFileRoute('/_authenticated/personal/')({
  validateSearch: (search) => personnelSearchSchema.parse(search),
  component: PersonalPage,
})

function PersonalPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const closeDetail = () => {
    void navigate({
      search: (prev) => ({ ...prev, detailId: '' }),
      replace: true,
    })
  }
  return (
    <RequireCapability capability="personnel.view">
      <PersonnelPage
        query={search}
        onOpen={(detailId) => {
          void navigate({ search: (prev) => ({ ...prev, detailId }) })
        }}
        onUpdate={(patch) => {
          void navigate({
            search: (prev) => ({ ...prev, ...patch }),
            replace: true,
          })
        }}
      />
      {search.detailId ? (
        <PersonnelDetailPage
          id={search.detailId}
          panel
          onClose={closeDetail}
          renderMediaSection={(person, media, nodes, embedded) => (
            <PersonMediaPanel
              person={person}
              media={media}
              nodes={nodes}
              embedded={embedded}
            />
          )}
        />
      ) : null}
    </RequireCapability>
  )
}

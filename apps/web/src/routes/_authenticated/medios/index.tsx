import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { MediaDetailPage, MediaPage, mediaSearchSchema } from '@/features/media'

export const Route = createFileRoute('/_authenticated/medios/')({
  validateSearch: (search) => mediaSearchSchema.parse(search),
  component: MediosRoute,
})

function MediosRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <RequireCapability capability="media.view">
      <MediaPage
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
        <MediaDetailPage
          id={search.detailId}
          panel
          onClose={() => {
            void navigate({
              search: (prev) => ({ ...prev, detailId: '' }),
              replace: true,
            })
          }}
        />
      ) : null}
    </RequireCapability>
  )
}

import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import {
  MediaDetailPage,
  PersonMediaPanel,
  ReplaceMediaDialog,
} from '@/features/media'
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
      search: (prev) => ({ ...prev, detailId: '', mediaDetailId: '' }),
      replace: true,
    })
  }
  return (
    <RequireCapability capability="personnel.view">
      <PersonnelPage
        query={search}
        onOpen={(detailId) => {
          void navigate({
            search: (prev) => ({ ...prev, detailId, mediaDetailId: '' }),
          })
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
          onClose={closeDetail}
          renderMediaSection={(person, media, nodes) => (
            <PersonMediaPanel
              person={person}
              media={media}
              nodes={nodes}
              embedded
            />
          )}
          renderReplaceDialog={(props) => <ReplaceMediaDialog {...props} />}
        />
      ) : null}
      {search.mediaDetailId ? (
        <MediaDetailPage
          id={search.mediaDetailId}
          side="left"
          onClose={() => {
            void navigate({
              search: (prev) => ({ ...prev, mediaDetailId: '' }),
              replace: true,
            })
          }}
        />
      ) : null}
    </RequireCapability>
  )
}

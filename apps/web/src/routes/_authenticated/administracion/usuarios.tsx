import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { UsersPage, usersSearchSchema } from '@/features/authorization'

export const Route = createFileRoute('/_authenticated/administracion/usuarios')(
  {
    validateSearch: (search) => usersSearchSchema.parse(search),
    component: UsuariosRoute,
  },
)

function UsuariosRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <RequireCapability capability="users.view">
      <UsersPage
        page={search.page}
        search={search.search}
        onSearchChange={(value) => {
          void navigate({
            search: (prev) => ({ ...prev, search: value, page: 1 }),
            replace: true,
          })
        }}
        onPageChange={(page) => {
          void navigate({ search: (prev) => ({ ...prev, page }) })
        }}
      />
    </RequireCapability>
  )
}

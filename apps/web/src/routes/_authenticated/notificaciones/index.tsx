import { createFileRoute } from '@tanstack/react-router'

import {
  notificationSearchSchema,
  NotificationsPage,
} from '@/features/notifications'

export const Route = createFileRoute('/_authenticated/notificaciones/')({
  validateSearch: (search) => notificationSearchSchema.parse(search),
  component: NotificacionesRoute,
})

function NotificacionesRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <NotificationsPage
      query={search}
      onUpdate={(patch) => {
        void navigate({
          search: (prev) => ({ ...prev, ...patch }),
          replace: true,
        })
      }}
    />
  )
}

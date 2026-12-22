import { createFileRoute } from '@tanstack/react-router'

import { ModulePlaceholder } from '@/components/shared/module-placeholder'

export const Route = createFileRoute('/_authenticated/notificaciones/')({
  component: NotificacionesPage,
})

function NotificacionesPage() {
  return (
    <ModulePlaceholder
      title="Notificaciones"
      description="Avisos internos de tiquetes, inventario y cambios de cuenta."
    />
  )
}

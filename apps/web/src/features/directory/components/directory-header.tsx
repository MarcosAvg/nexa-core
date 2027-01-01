import { Mail, Plus } from 'lucide-react'
import type { ReactNode } from 'react'

import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'

export function DirectoryHeader({
  canManage,
  canEmailAll,
  emailAllPending = false,
  onAdd,
  onEmailAll,
  exportAction,
}: {
  canManage: boolean
  canEmailAll: boolean
  emailAllPending?: boolean
  onAdd: () => void
  onEmailAll: () => void
  exportAction: ReactNode
}) {
  return (
    <PageHeader
      title="Directorio de contactos"
      description="Personas seleccionadas del inventario con su ubicación y datos de contacto."
      actions={
        <div className="flex flex-wrap gap-2">
          {exportAction}
          {canEmailAll ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={emailAllPending}
              onClick={onEmailAll}
            >
              <Mail aria-hidden="true" />
              Enviar correo a todos
            </Button>
          ) : null}
          {canManage ? (
            <Button type="button" className="min-h-11" onClick={onAdd}>
              <Plus aria-hidden="true" />
              Agregar contacto
            </Button>
          ) : null}
        </div>
      }
    />
  )
}

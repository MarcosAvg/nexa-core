import { Copy, Mail, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { openAddressMailto } from '@/lib/mailto'

import type { DirectoryContact } from '../schemas'

async function copyEmail(email: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(email)
    toast.success('Correo copiado')
  } catch {
    toast.error('No se pudo copiar el correo')
  }
}

export function DirectoryRowActions({
  contact,
  canManage,
  onOpenPerson,
  onRemove,
}: {
  contact: DirectoryContact
  canManage: boolean
  onOpenPerson?: (personId: string) => void
  onRemove: (contact: DirectoryContact) => void
}) {
  const email = contact.email
  return (
    <div className="flex items-center justify-end gap-1">
      {onOpenPerson ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onOpenPerson(contact.personId)}
        >
          Ver
        </Button>
      ) : null}
      <IconButton
        label="Copiar correo"
        icon={<Copy aria-hidden="true" />}
        size="sm"
        disabled={!email}
        onClick={() => {
          if (email) void copyEmail(email)
        }}
      />
      <IconButton
        label="Enviar correo"
        icon={<Mail aria-hidden="true" />}
        size="sm"
        disabled={!email}
        onClick={() => {
          if (email) openAddressMailto(email)
        }}
      />
      {canManage ? (
        <IconButton
          label="Quitar del directorio"
          icon={<Trash2 aria-hidden="true" />}
          size="sm"
          tone="destructive"
          onClick={() => onRemove(contact)}
        />
      ) : null}
    </div>
  )
}

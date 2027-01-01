import { contactFullName, contactLocation } from '../domain/contact'
import type { DirectoryContact } from '../schemas'
import { DirectoryRowActions } from './directory-row-actions'

function DirectoryCard({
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
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div>
        <p className="font-medium">{contactFullName(contact)}</p>
        <p className="text-xs text-muted-foreground">
          {contact.employeeNumber ?? 'Sin número'}
        </p>
      </div>
      <div className="grid gap-1 text-sm">
        <p>{contact.organizationalUnitName}</p>
        <p className="text-muted-foreground">{contactLocation(contact)}</p>
        <p>{contact.phone ?? '—'}</p>
        <p>{contact.email ?? '—'}</p>
      </div>
      <DirectoryRowActions
        contact={contact}
        canManage={canManage}
        onOpenPerson={onOpenPerson}
        onRemove={onRemove}
      />
    </article>
  )
}

export function DirectoryCards({
  contacts,
  canManage,
  onOpenPerson,
  onRemove,
}: {
  contacts: DirectoryContact[]
  canManage: boolean
  onOpenPerson?: (personId: string) => void
  onRemove: (contact: DirectoryContact) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      {contacts.map((contact) => (
        <DirectoryCard
          key={contact.personId}
          contact={contact}
          canManage={canManage}
          onOpenPerson={onOpenPerson}
          onRemove={onRemove}
        />
      ))}
    </div>
  )
}

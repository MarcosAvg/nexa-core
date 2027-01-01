import { DataTable, type DataTableColumn } from '@/components/shared/data-table'

import { contactFullName, contactLocation } from '../domain/contact'
import type { DirectoryContact } from '../schemas'
import { DirectoryCards } from './directory-cards'
import { DirectoryRowActions } from './directory-row-actions'

type Actions = {
  canManage: boolean
  onOpenPerson?: (personId: string) => void
  onRemove: (contact: DirectoryContact) => void
}

function directoryColumns({
  canManage,
  onOpenPerson,
  onRemove,
}: Actions): Array<DataTableColumn<DirectoryContact>> {
  return [
    {
      id: 'name',
      header: 'Nombre',
      cell: (contact) => (
        <div>
          <p className="font-medium">{contactFullName(contact)}</p>
          <p className="text-xs text-muted-foreground">
            {contact.employeeNumber ?? 'Sin número'}
          </p>
        </div>
      ),
    },
    {
      id: 'unit',
      header: 'Unidad organizacional',
      cell: (contact) => contact.organizationalUnitName,
    },
    {
      id: 'location',
      header: 'Ubicación',
      cell: (contact) => contactLocation(contact),
    },
    {
      id: 'phone',
      header: 'Teléfono',
      cell: (contact) => contact.phone ?? '—',
    },
    {
      id: 'email',
      header: 'Correo',
      cell: (contact) => contact.email ?? '—',
    },
    {
      id: 'actions',
      header: 'Acciones',
      align: 'right',
      cell: (contact) => (
        <DirectoryRowActions
          contact={contact}
          canManage={canManage}
          onOpenPerson={onOpenPerson}
          onRemove={onRemove}
        />
      ),
    },
  ]
}

export function DirectoryTable({
  contacts,
  canManage,
  onOpenPerson,
  onRemove,
}: Actions & { contacts: DirectoryContact[] }) {
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={contacts}
          getRowId={(contact) => contact.personId}
          columns={directoryColumns({ canManage, onOpenPerson, onRemove })}
          onRowClick={
            onOpenPerson
              ? (contact) => onOpenPerson(contact.personId)
              : undefined
          }
        />
      </div>
      <div className="lg:hidden">
        <DirectoryCards
          contacts={contacts}
          canManage={canManage}
          onOpenPerson={onOpenPerson}
          onRemove={onRemove}
        />
      </div>
    </>
  )
}

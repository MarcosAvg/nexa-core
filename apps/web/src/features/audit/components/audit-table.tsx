import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { formatAuditDate } from '../domain/labels'
import type { AuditEvent } from '../schemas'
import { AuditCards } from './audit-cards'
import {
  AuditActionBadge,
  AuditData,
  AuditReferences,
} from './audit-event-parts'

const columns: Array<DataTableColumn<AuditEvent>> = [
  {
    id: 'date',
    header: 'Fecha',
    cell: (event) => (
      <span className="whitespace-nowrap text-xs text-muted-foreground">
        {formatAuditDate(event.createdAt)}
      </span>
    ),
  },
  {
    id: 'actor',
    header: 'Actor',
    hideBelow: '2xl',
    cell: (event) => <span className="font-mono text-xs">{event.actorId}</span>,
  },
  {
    id: 'entity',
    header: 'Entidad',
    cell: (event) => (
      <div>
        <p className="font-medium">{event.entityType}</p>
        <p className="font-mono text-xs text-muted-foreground">
          {event.entityId}
        </p>
      </div>
    ),
  },
  {
    id: 'action',
    header: 'Acción',
    cell: (event) => <AuditActionBadge action={event.action} />,
  },
  {
    id: 'reference',
    header: 'Referencia',
    hideBelow: 'xl',
    cell: (event) => <AuditReferences event={event} />,
  },
  {
    id: 'data',
    header: 'Datos',
    hideBelow: '2xl',
    cell: (event) => <AuditData data={event.data} />,
  },
]

export function AuditTable({ items }: { items: AuditEvent[] }) {
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={items}
          getRowId={(event) => String(event.id)}
          columns={columns}
        />
      </div>
      <div className="lg:hidden">
        <AuditCards items={items} />
      </div>
    </>
  )
}

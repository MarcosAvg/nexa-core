import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import type { AuditEvent } from '../schemas'
import { AuditCards } from './audit-cards'
import {
  AuditActivity,
  AuditActor,
  AuditDate,
  AuditDetails,
  AuditModule,
  AuditReferences,
} from './audit-event-parts'

const columns: Array<DataTableColumn<AuditEvent>> = [
  {
    id: 'date',
    header: 'Fecha',
    cell: (event) => <AuditDate event={event} />,
  },
  {
    id: 'actor',
    header: 'Usuario',
    hideBelow: 'xl',
    cell: (event) => <AuditActor event={event} />,
  },
  {
    id: 'activity',
    header: 'Actividad',
    cell: (event) => (
      <div className="flex max-w-md flex-col gap-1">
        <AuditActivity event={event} />
        <AuditModule event={event} />
      </div>
    ),
  },
  {
    id: 'reference',
    header: 'Referencia',
    hideBelow: 'xl',
    cell: (event) => <AuditReferences event={event} />,
  },
  {
    id: 'details',
    header: 'Detalles',
    hideBelow: '2xl',
    cell: (event) => <AuditDetails event={event} />,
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

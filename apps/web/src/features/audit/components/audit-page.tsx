import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { PageHeader } from '@/components/shared/page-header'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { auditKeys } from '@/lib/query-keys'
import { fetchAuditEvents } from '../api/audit-api'
import type { AuditSearch } from '../schemas'
import { AuditFilters } from './audit-filters'
import { AuditPurgeDialog } from './audit-purge-dialog'
import { AuditTable } from './audit-table'

function AuditHeader({
  canPurge,
  onPurge,
}: {
  canPurge: boolean
  onPurge: () => void
}) {
  return (
    <PageHeader
      title="Auditoría"
      description="Historial inmutable de cambios y movimientos de la instancia."
      actions={
        canPurge ? (
          <Button type="button" variant="outline" onClick={onPurge}>
            Purgar
          </Button>
        ) : undefined
      }
    />
  )
}

export function AuditPage({
  query,
  onUpdate,
}: {
  query: AuditSearch
  onUpdate: (patch: Partial<AuditSearch>) => void
}) {
  const canPurge = useAuth().can('audit.purge')
  const [showPurge, setShowPurge] = useState(false)
  const eventsQuery = useQuery({
    queryKey: auditKeys.list(JSON.stringify(query)),
    queryFn: () => fetchAuditEvents(query),
    placeholderData: keepPreviousData,
  })
  const data = eventsQuery.data
  return (
    <>
      <AuditHeader canPurge={canPurge} onPurge={() => setShowPurge(true)} />
      <AuditFilters query={query} onUpdate={onUpdate} />
      {eventsQuery.error ? <ErrorAlert error={eventsQuery.error} /> : null}
      {eventsQuery.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Cargando auditoría…
        </p>
      ) : null}
      {data ? (
        <>
          {data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay eventos que coincidan con los filtros.
            </p>
          ) : (
            <AuditTable items={data.items} />
          )}
          <PaginationControls
            page={query.page}
            pageSize={data.pageSize}
            total={data.total}
            onPageChange={(page) => onUpdate({ page })}
          />
        </>
      ) : null}
      {showPurge ? (
        <AuditPurgeDialog onClose={() => setShowPurge(false)} />
      ) : null}
    </>
  )
}

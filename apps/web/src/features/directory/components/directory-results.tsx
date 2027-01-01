import { Contact } from 'lucide-react'

import { EmptyState } from '@/components/shared/empty-state'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'

import { emptyDirectoryFilters, hasDirectoryFilters } from '../domain/filters'
import type {
  DirectoryContact,
  DirectoryPage as DirectoryPageData,
  DirectorySearch,
} from '../schemas'
import { DirectoryTable } from './directory-table'

export function DirectoryResults({
  data,
  query,
  canManage,
  onUpdate,
  onOpenPerson,
  onRemove,
}: {
  data: DirectoryPageData
  query: DirectorySearch
  canManage: boolean
  onUpdate: (patch: Partial<DirectorySearch>) => void
  onOpenPerson?: (personId: string) => void
  onRemove: (contact: DirectoryContact) => void
}) {
  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={Contact}
        title="Sin contactos en el directorio"
        description="No hay personas que coincidan con los filtros."
        action={
          hasDirectoryFilters(query) ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => onUpdate(emptyDirectoryFilters)}
            >
              Limpiar filtros
            </Button>
          ) : undefined
        }
      />
    )
  }
  return (
    <>
      <DirectoryTable
        contacts={data.items}
        canManage={canManage}
        onOpenPerson={onOpenPerson}
        onRemove={onRemove}
      />
      <PaginationControls
        page={query.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(page) => onUpdate({ page })}
      />
    </>
  )
}

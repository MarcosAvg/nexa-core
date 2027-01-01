import { LoadingList } from '@/components/shared/loading-list'
import { RetryAlert } from '@/components/shared/retry-alert'

import { useDirectoryPageState } from '../hooks/use-directory-contacts'
import type { DirectorySearch } from '../schemas'
import { AddContactDialog } from './add-contact-dialog'
import { DirectoryFilters } from './directory-filters'
import { DirectoryPageHeader } from './directory-page-header'
import { DirectoryResults } from './directory-results'
import { RemoveContactDialog } from './remove-contact-dialog'

export function DirectoryPage({
  query,
  onUpdate,
  onOpenPerson,
}: {
  query: DirectorySearch
  onUpdate: (patch: Partial<DirectorySearch>) => void
  onOpenPerson?: (personId: string) => void
}) {
  const state = useDirectoryPageState(query)
  return (
    <>
      <DirectoryPageHeader
        query={query}
        canManage={state.canManage}
        canEmailAll={state.canEmailAll}
        emailAllPending={state.emailAll.isPending}
        onAdd={() => state.setAddOpen(true)}
        onEmailAll={() => state.emailAll.mutate()}
      />
      <DirectoryFilters
        query={query}
        units={state.units}
        nodes={state.nodes}
        onUpdate={onUpdate}
      />
      <RetryAlert error={state.error} onRetry={state.refetch} />
      {state.contactsQuery.isLoading ? <LoadingList /> : null}
      {state.data ? (
        <DirectoryResults
          data={state.data}
          query={query}
          canManage={state.canManage}
          onUpdate={onUpdate}
          onOpenPerson={onOpenPerson}
          onRemove={state.requestRemove}
        />
      ) : null}
      {state.addOpen ? (
        <AddContactDialog
          existingPersonIds={
            new Set(state.contacts.map((item) => item.personId))
          }
          units={state.units}
          nodes={state.nodes}
          onClose={() => state.setAddOpen(false)}
        />
      ) : null}
      <RemoveContactDialog
        target={state.removeTarget}
        isPending={state.removeMutation.isPending}
        error={state.removeMutation.error}
        onConfirm={state.confirmRemove}
        onClose={state.closeRemove}
      />
    </>
  )
}

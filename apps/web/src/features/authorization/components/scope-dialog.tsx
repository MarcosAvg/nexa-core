import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ButtonGrid } from '@/components/shared/button-grid'
import { FormSection } from '@/components/shared/form-section'
import { LoadingList } from '@/components/shared/loading-list'
import { Modal } from '@/components/shared/modal'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { authorizationKeys } from '@/lib/query-keys'
import { fetchUserScope, replaceUserScope } from '../api/authorization-api'
import type { ScopeEntry, User } from '../schemas'
import { ScopeSelector } from './scope-selector'

function ScopeEditor({
  userId,
  initialEntries,
  canManage,
  onClose,
}: {
  userId: string
  initialEntries: ScopeEntry[]
  canManage: boolean
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [entries, setEntries] = useState(initialEntries)
  const mutation = useMutation({
    mutationFn: (values: ScopeEntry[]) => replaceUserScope(userId, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: authorizationKeys.userScope(userId),
      })
      toast.success('Alcance actualizado')
      onClose()
    },
  })
  return (
    <>
      <FormSection
        title="Edificios y unidades organizacionales"
        description="Marca los edificios y las unidades a los que tendrá acceso esta cuenta."
      >
        <ScopeSelector entries={entries} onChange={setEntries} />
      </FormSection>
      <ModalFooter>
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        <ButtonGrid
          columns={canManage ? 2 : 1}
          className="w-full lg:justify-end"
        >
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onClose}
          >
            {canManage ? 'Cancelar' : 'Cerrar'}
          </Button>
          {canManage ? (
            <Button
              type="button"
              className="min-h-11"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(entries)}
            >
              {mutation.isPending ? 'Guardando…' : 'Guardar alcance'}
            </Button>
          ) : null}
        </ButtonGrid>
      </ModalFooter>
    </>
  )
}

function scopeTitle(user: User | null): string {
  return user ? `Alcance de ${user.fullName}` : 'Alcance'
}

function ScopeDialogBody({
  user,
  canManage,
  onClose,
}: {
  user: User | null
  canManage: boolean
  onClose: () => void
}) {
  const scopeQuery = useQuery({
    queryKey: authorizationKeys.userScope(user?.id ?? ''),
    queryFn: () => fetchUserScope(user?.id ?? ''),
    enabled: Boolean(user),
  })
  return (
    <div className="flex flex-col gap-4">
      {user?.hasGlobalScope ? (
        <Alert>
          <AlertDescription>
            Esta cuenta tiene acceso a toda la instancia; no necesita asignar
            edificios ni unidades.
          </AlertDescription>
        </Alert>
      ) : null}
      {scopeQuery.error ? <ErrorAlert error={scopeQuery.error} /> : null}
      {scopeQuery.isLoading ? <LoadingList rows={2} /> : null}
      {user && scopeQuery.data ? (
        <ScopeEditor
          key={user.id}
          userId={user.id}
          initialEntries={scopeQuery.data}
          canManage={canManage}
          onClose={onClose}
        />
      ) : null}
    </div>
  )
}

export function ScopeDialog({
  user,
  onClose,
}: {
  user: User | null
  onClose: () => void
}) {
  const canManage = useAuth().can('users.manage')
  return (
    <Modal
      open={Boolean(user)}
      onClose={onClose}
      title={scopeTitle(user)}
      description="Elige los edificios y unidades organizacionales que esta cuenta puede ver y gestionar."
      className="max-w-3xl"
    >
      <ScopeDialogBody user={user} canManage={canManage} onClose={onClose} />
    </Modal>
  )
}

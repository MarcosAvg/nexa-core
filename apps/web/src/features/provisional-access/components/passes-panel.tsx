import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QrCode, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { LoadingList } from '@/components/shared/loading-list'
import { Modal } from '@/components/shared/modal'
import { RetryAlert } from '@/components/shared/retry-alert'
import { Button } from '@/components/ui/button'
import { provisionalAccessKeys } from '@/lib/query-keys'

import {
  fetchTemporaryPasses,
  revokeTemporaryPass,
} from '../api/provisional-access-api'
import type { TemporaryPass } from '../schemas'
import { QrImage } from './qr-image'

const dateFormat = new Intl.DateTimeFormat('es-MX', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function PassQrModal({
  pass,
  onClose,
}: {
  pass: TemporaryPass
  onClose: () => void
}) {
  return (
    <Modal open onClose={onClose} title={`Pase temporal · ${pass.personName}`}>
      <div className="flex flex-col gap-3">
        <p className="text-sm">
          <span className="font-medium">{pass.mediaTypeName}</span> · Motivo:{' '}
          {pass.reasonName}
        </p>
        <QrImage
          token={pass.token}
          fileName={`pase_${pass.personName.replace(/\s+/g, '_')}_${pass.mediaTypeName.replace(/\s+/g, '_')}`}
          personId={pass.personId}
          personName={pass.personName}
          personEmail={pass.personEmail}
          mediaTypeName={pass.mediaTypeName}
          reasonName={pass.reasonName}
          employeeNumber={pass.employeeNumber}
          organizationalUnitName={pass.organizationalUnitName}
          buildingName={pass.buildingName}
          createdAt={pass.createdAt}
        />
      </div>
    </Modal>
  )
}

function passIdentityColumns(): Array<DataTableColumn<TemporaryPass>> {
  return [
    {
      id: 'person',
      header: 'Persona',
      cell: (pass) => (
        <div>
          <p className="font-medium">{pass.personName}</p>
          <p className="text-xs text-muted-foreground">
            {pass.organizationalUnitName} · {pass.buildingName}
          </p>
        </div>
      ),
    },
    {
      id: 'media',
      header: 'Medio y motivo',
      cell: (pass) => (
        <div>
          <p>{pass.mediaTypeName}</p>
          <p className="text-xs text-muted-foreground">{pass.reasonName}</p>
        </div>
      ),
    },
    {
      id: 'created',
      header: 'Generado',
      hideBelow: 'md',
      cell: (pass) => (
        <span className="text-xs">
          {dateFormat.format(new Date(pass.createdAt))}
        </span>
      ),
    },
  ]
}

function passActionColumn(
  canManage: boolean,
  onShow: (pass: TemporaryPass) => void,
  onRevoke: (pass: TemporaryPass) => void,
): DataTableColumn<TemporaryPass> {
  return {
    id: 'actions',
    header: '',
    align: 'right',
    cell: (pass) => (
      <div className="flex justify-end gap-1">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={`Ver QR de ${pass.personName}`}
          onClick={() => onShow(pass)}
        >
          <QrCode aria-hidden="true" />
        </Button>
        {canManage ? (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={`Revocar pase de ${pass.personName}`}
            onClick={() => onRevoke(pass)}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    ),
  }
}

export function PassesPanel({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient()
  const [showing, setShowing] = useState<TemporaryPass | null>(null)
  const [revoking, setRevoking] = useState<TemporaryPass | null>(null)
  const passes = useQuery({
    queryKey: provisionalAccessKeys.passes,
    queryFn: fetchTemporaryPasses,
  })
  const revoke = useMutation({
    mutationFn: (id: string) => revokeTemporaryPass(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['provisional-access'] })
      toast.success('Pase revocado')
      setRevoking(null)
    },
  })
  if (passes.isLoading) return <LoadingList />
  if (passes.error) {
    return (
      <RetryAlert error={passes.error} onRetry={() => void passes.refetch()} />
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <DataTable
        columns={[
          ...passIdentityColumns(),
          passActionColumn(canManage, setShowing, setRevoking),
        ]}
        rows={passes.data ?? []}
        getRowId={(pass) => pass.id}
        empty={
          <EmptyState
            title="Sin pases temporales vigentes"
            description="Genera un pase desde el detalle de una persona."
          />
        }
      />
      {showing ? (
        <PassQrModal pass={showing} onClose={() => setShowing(null)} />
      ) : null}
      <ConfirmDialog
        open={Boolean(revoking)}
        title="Revocar pase temporal"
        message={`¿Revocar el pase de ${revoking?.personName ?? 'la persona'}? El QR dejará de ser válido.`}
        confirmLabel="Revocar"
        isPending={revoke.isPending}
        error={revoke.error}
        onClose={() => setRevoking(null)}
        onConfirm={() => {
          if (revoking) revoke.mutate(revoking.id)
        }}
      />
    </div>
  )
}

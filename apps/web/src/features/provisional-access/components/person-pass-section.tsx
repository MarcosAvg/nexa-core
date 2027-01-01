import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ErrorAlert } from '@/components/shared/error-alert'
import { PanelSection } from '@/components/shared/panel-kit'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { useAuth } from '@/features/auth'
import { provisionalAccessKeys } from '@/lib/query-keys'

import {
  createTemporaryPass,
  fetchPersonPasses,
  fetchProvisionalOptions,
  revokeTemporaryPass,
} from '../api/provisional-access-api'
import type { ProvisionalOptions, TemporaryPass } from '../schemas'
import { QrImage } from './qr-image'

type GenerateFieldsProps = {
  availableTypes: ProvisionalOptions['mediaTypes']
  reasons: ProvisionalOptions['reasons']
  mediaTypeId: string
  setMediaTypeId: (value: string) => void
  reasonId: string
  setReasonId: (value: string) => void
  error: unknown
  pending: boolean
  onSubmit: () => void
}

function PassGenerateFields(props: GenerateFieldsProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="pass-media-type" className="font-medium">
          Medio de acceso
        </label>
        <Select
          id="pass-media-type"
          className="min-h-11"
          value={props.mediaTypeId}
          onChange={(event) => props.setMediaTypeId(event.target.value)}
        >
          {props.availableTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="pass-reason" className="font-medium">
          Motivo
        </label>
        <Select
          id="pass-reason"
          className="min-h-11"
          value={props.reasonId}
          onChange={(event) => props.setReasonId(event.target.value)}
        >
          {props.reasons.map((reason) => (
            <option key={reason.id} value={reason.id}>
              {reason.name}
            </option>
          ))}
        </Select>
      </div>
      {props.error ? <ErrorAlert error={props.error} /> : null}
      <Button
        type="button"
        className="min-h-11"
        disabled={props.pending || !props.mediaTypeId || !props.reasonId}
        onClick={props.onSubmit}
      >
        {props.pending ? 'Generando…' : 'Generar pase temporal'}
      </Button>
    </div>
  )
}

function GeneratePassForm({
  personId,
  usedMediaTypeIds,
  options,
}: {
  personId: string
  usedMediaTypeIds: string[]
  options: ProvisionalOptions
}) {
  const queryClient = useQueryClient()
  const availableTypes = options.mediaTypes.filter(
    (type) => !usedMediaTypeIds.includes(type.id),
  )
  const [mediaTypeId, setMediaTypeId] = useState('')
  const [reasonId, setReasonId] = useState('')
  const selectedMedia = mediaTypeId || availableTypes[0]?.id || ''
  const selectedReason = reasonId || options.reasons[0]?.id || ''
  const mutation = useMutation({
    mutationFn: () =>
      createTemporaryPass({
        personId,
        mediaTypeId: selectedMedia,
        reasonId: selectedReason,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: provisionalAccessKeys.personPasses(personId),
      })
      await queryClient.invalidateQueries({
        queryKey: provisionalAccessKeys.passes,
      })
      toast.success('Pase temporal generado')
    },
  })
  if (availableTypes.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        La persona ya tiene pase vigente o no hay medios de referencia
        configurados en los edificios de tu alcance.
      </p>
    )
  }
  return (
    <PassGenerateFields
      availableTypes={availableTypes}
      reasons={options.reasons}
      mediaTypeId={selectedMedia}
      setMediaTypeId={setMediaTypeId}
      reasonId={selectedReason}
      setReasonId={setReasonId}
      error={mutation.error}
      pending={mutation.isPending}
      onSubmit={() => mutation.mutate()}
    />
  )
}

function PassCard({
  pass,
  canManage,
  onRevoke,
}: {
  pass: TemporaryPass
  canManage: boolean
  onRevoke: (pass: TemporaryPass) => void
}) {
  const safePerson = pass.personName.replace(/\s+/g, '_')
  const safeMedia = pass.mediaTypeName.replace(/\s+/g, '_')
  return (
    <div className="flex flex-col gap-2 rounded-xl border p-3">
      <div className="text-sm">
        <p className="font-semibold">{pass.mediaTypeName}</p>
        <p className="text-muted-foreground">Motivo: {pass.reasonName}</p>
      </div>
      <QrImage
        token={pass.token}
        fileName={`pase_${safePerson}_${safeMedia}`}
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
      {canManage ? (
        <Button
          type="button"
          variant="destructive"
          size="sm"
          className="min-h-11"
          onClick={() => onRevoke(pass)}
        >
          Revocar pase
        </Button>
      ) : null}
    </div>
  )
}

function PassList({
  passes,
  canManage,
  onRevoke,
}: {
  passes: TemporaryPass[]
  canManage: boolean
  onRevoke: (pass: TemporaryPass) => void
}) {
  if (passes.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Sin pase temporal vigente.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {passes.map((pass) => (
        <PassCard
          key={pass.id}
          pass={pass}
          canManage={canManage}
          onRevoke={onRevoke}
        />
      ))}
    </div>
  )
}

function useRevokePass(personId: string, onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => revokeTemporaryPass(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: provisionalAccessKeys.personPasses(personId),
      })
      await queryClient.invalidateQueries({
        queryKey: provisionalAccessKeys.passes,
      })
      toast.success('Pase revocado')
      onDone()
    },
  })
}

export function PersonPassSection({ personId }: { personId: string }) {
  const { can } = useAuth()
  const canView =
    can('provisional_access.view') || can('provisional_access.manage')
  const canManage = can('provisional_access.manage')
  const [revokeTarget, setRevokeTarget] = useState<TemporaryPass | null>(null)
  const query = useQuery({
    queryKey: provisionalAccessKeys.personPasses(personId),
    queryFn: () => fetchPersonPasses(personId),
    enabled: canView,
  })
  const options = useQuery({
    queryKey: provisionalAccessKeys.options,
    queryFn: fetchProvisionalOptions,
    enabled: canView,
  })
  const revoke = useRevokePass(personId, () => setRevokeTarget(null))
  if (!canView) return null
  const passes = query.data ?? []
  return (
    <PanelSection title="Acceso provisional">
      <div className="flex flex-col gap-4">
        {query.error ? <ErrorAlert error={query.error} /> : null}
        {canManage && options.data ? (
          <GeneratePassForm
            personId={personId}
            usedMediaTypeIds={passes.map((pass) => pass.mediaTypeId)}
            options={options.data}
          />
        ) : null}
        <PassList
          passes={passes}
          canManage={canManage}
          onRevoke={setRevokeTarget}
        />
      </div>
      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revocar pase temporal"
        message="El código QR dejará de ser válido para registrar accesos."
        confirmLabel="Revocar"
        isPending={revoke.isPending}
        error={revoke.error}
        onClose={() => setRevokeTarget(null)}
        onConfirm={() => {
          if (revokeTarget) revoke.mutate(revokeTarget.id)
        }}
      />
    </PanelSection>
  )
}

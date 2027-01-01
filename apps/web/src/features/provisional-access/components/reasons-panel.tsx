import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { provisionalAccessKeys } from '@/lib/query-keys'

import {
  createProvisionalReason,
  deleteProvisionalReason,
  fetchProvisionalReasons,
  updateProvisionalReason,
} from '../api/provisional-access-api'
import type { ProvisionalReason } from '../schemas'

function ReasonCreateForm() {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const create = useMutation({
    mutationFn: () => createProvisionalReason(name.trim()),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['provisional-access'] })
      setName('')
      toast.success('Motivo creado')
    },
  })
  return (
    <div className="flex flex-col gap-2">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (name.trim()) create.mutate()
        }}
      >
        <Input
          aria-label="Nombre del motivo"
          placeholder="Nuevo motivo"
          className="min-h-11 flex-1"
          value={name}
          maxLength={160}
          onChange={(event) => setName(event.target.value)}
        />
        <Button
          type="submit"
          className="min-h-11"
          disabled={!name.trim() || create.isPending}
        >
          <Plus aria-hidden="true" />
          Agregar
        </Button>
      </form>
      {create.error ? <ErrorAlert error={create.error} /> : null}
    </div>
  )
}

function ReasonRow({
  reason,
  onToggle,
  onDelete,
}: {
  reason: ProvisionalReason
  onToggle: (reason: ProvisionalReason) => void
  onDelete: (reason: ProvisionalReason) => void
}) {
  return (
    <li className="flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 py-2">
      <span className="flex items-center gap-2 text-sm">
        {reason.name}
        {!reason.isActive ? (
          <StatusBadge tone="neutral">Inactivo</StatusBadge>
        ) : null}
      </span>
      <div className="flex gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          onClick={() => onToggle(reason)}
        >
          {reason.isActive ? 'Desactivar' : 'Activar'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Eliminar motivo ${reason.name}`}
          onClick={() => onDelete(reason)}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  )
}

export function ReasonsPanel() {
  const queryClient = useQueryClient()
  const reasons = useQuery({
    queryKey: provisionalAccessKeys.reasons,
    queryFn: fetchProvisionalReasons,
  })
  const update = useMutation({
    mutationFn: (reason: ProvisionalReason) =>
      updateProvisionalReason(reason.id, { isActive: !reason.isActive }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['provisional-access'] })
      toast.success('Motivo actualizado')
    },
  })
  const remove = useMutation({
    mutationFn: (reason: ProvisionalReason) =>
      deleteProvisionalReason(reason.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['provisional-access'] })
      toast.success('Motivo eliminado')
    },
  })
  if (reasons.isLoading) return <LoadingList />
  if (reasons.error) return <ErrorAlert error={reasons.error} />
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <ReasonCreateForm />
      {update.error ? <ErrorAlert error={update.error} /> : null}
      {remove.error ? <ErrorAlert error={remove.error} /> : null}
      <ul className="flex flex-col gap-2">
        {(reasons.data ?? []).map((reason) => (
          <ReasonRow
            key={reason.id}
            reason={reason}
            onToggle={(item) => update.mutate(item)}
            onDelete={(item) => remove.mutate(item)}
          />
        ))}
      </ul>
    </div>
  )
}

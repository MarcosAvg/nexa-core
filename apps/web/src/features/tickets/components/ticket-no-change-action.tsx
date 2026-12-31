import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { resolveTicket } from '../api/tickets-api'
import { canResolveWithoutChange } from '../domain/ticket-rules'
import type { TicketDetail } from '../schemas'

export function TicketNoChangeAction({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => resolveTicket(ticket.id, { outcome: 'no_change' }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['personnel'] }),
        queryClient.invalidateQueries({ queryKey: ['media'] }),
        queryClient.invalidateQueries({ queryKey: ['documents'] }),
      ])
      toast.success('Tiquet resuelto sin cambios')
      setOpen(false)
      onClose()
    },
  })
  if (!canResolveWithoutChange(ticket)) return null
  return (
    <>
      <div className="flex justify-end">
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          Resolver sin cambio
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        title="Resolver sin cambio"
        message="El tiquet se marcará como resuelto sin cambiar el inventario."
        confirmLabel="Resolver sin cambio"
        tone="warning"
        isPending={mutation.isPending}
        error={mutation.error}
        onConfirm={() => mutation.mutate()}
        onClose={() => {
          setOpen(false)
          mutation.reset()
        }}
      />
    </>
  )
}

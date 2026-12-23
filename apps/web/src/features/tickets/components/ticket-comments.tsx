import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/features/auth'
import { ticketsKeys } from '@/lib/query-keys'
import { addTicketComment } from '../api/tickets-api'
import { formatDateTime } from '../domain/labels'
import { ticketRequiredCapability } from '../domain/ticket-rules'
import type { TicketDetail } from '../schemas'

function CommentList({ ticket }: { ticket: TicketDetail }) {
  if (ticket.comments.length === 0) {
    return (
      <EmptyState
        title="Sin comentarios"
        description="Aún no hay respuestas en este tiquet."
      />
    )
  }
  return (
    <div className="flex flex-col gap-2">
      {ticket.comments.map((comment) => (
        <div key={comment.id} className="rounded-lg border px-3 py-2 text-sm">
          <p className="text-xs text-muted-foreground">
            {formatDateTime(comment.createdAt)} ·{' '}
            <span className="font-mono">{comment.authorId}</span>
          </p>
          <p className="whitespace-pre-wrap">{comment.body}</p>
        </div>
      ))}
    </div>
  )
}

function CommentForm({ ticket }: { ticket: TicketDetail }) {
  const queryClient = useQueryClient()
  const [body, setBody] = useState('')
  const mutation = useMutation({
    mutationFn: () => addTicketComment(ticket.id, body.trim()),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ticketsKeys.detail(ticket.id),
      })
      await queryClient.invalidateQueries({ queryKey: ['tickets', 'list'] })
      setBody('')
      toast.success('Comentario agregado')
    },
  })
  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor="ticket-comment-body" className="text-sm font-medium">
          Nuevo comentario
        </label>
        <Textarea
          id="ticket-comment-body"
          maxLength={4000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
      </div>
      {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
      <div className="flex justify-end">
        <Button
          type="button"
          className="min-h-11"
          disabled={!body.trim() || mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? 'Enviando…' : 'Comentar'}
        </Button>
      </div>
    </>
  )
}

export function TicketComments({ ticket }: { ticket: TicketDetail }) {
  const { user, can } = useAuth()
  const canParticipate =
    user?.id === ticket.requesterId ||
    (can('tickets.attend') && can(ticketRequiredCapability(ticket.type)))
  return (
    <Card>
      <CardHeader>
        <CardTitle>Comentarios</CardTitle>
        <CardDescription>
          Respuestas entre el solicitante y quien atiende el tiquet.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <CommentList ticket={ticket} />
        {canParticipate ? <CommentForm ticket={ticket} /> : null}
      </CardContent>
    </Card>
  )
}

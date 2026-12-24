import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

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
import {
  commentAuthorLabel,
  ticketRequiredCapability,
} from '../domain/ticket-rules'
import type { TicketDetail } from '../schemas'

function CommentList({ ticket }: { ticket: TicketDetail }) {
  if (ticket.comments.length === 0) {
    return (
      <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
        Aún no hay comentarios en este tiquet.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {ticket.comments.map((comment) => (
        <article
          key={comment.id}
          className="rounded-lg border bg-muted/20 px-3 py-2.5 text-sm"
        >
          <p className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              {commentAuthorLabel(ticket, comment.authorId)}
            </span>
            <time dateTime={comment.createdAt}>
              {formatDateTime(comment.createdAt)}
            </time>
          </p>
          <p className="mt-1.5 whitespace-pre-wrap">{comment.body}</p>
        </article>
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

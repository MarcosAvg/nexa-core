import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { FileField } from '@/components/shared/file-field'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ticketsKeys } from '@/lib/query-keys'
import {
  addTicketAttachment,
  downloadTicketAttachment,
} from '../api/tickets-api'
import { formatBytes, formatDateTime } from '../domain/labels'
import { ticketRequiredCapability } from '../domain/ticket-rules'
import type { TicketAttachment, TicketDetail } from '../schemas'

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result)
      resolve(result.split(',')[1] ?? '')
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function triggerDownload(blob: Blob, attachment: TicketAttachment) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `adjunto-${attachment.id}`
  link.click()
  URL.revokeObjectURL(url)
}

function AttachmentList({
  attachments,
  pending,
  canParticipate,
  onDownload,
}: {
  attachments: TicketAttachment[]
  pending: boolean
  canParticipate: boolean
  onDownload: (attachment: TicketAttachment) => void
}) {
  if (attachments.length === 0) {
    return (
      <EmptyState
        title="Sin archivos adjuntos"
        description="Agrega evidencia o documentos al tiquet."
      />
    )
  }
  return (
    <div className="flex flex-col gap-2">
      {attachments.map((attachment) => (
        <div
          key={attachment.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
        >
          <div>
            <p className="font-medium">{attachment.mimeType}</p>
            <p className="text-xs text-muted-foreground">
              {formatBytes(attachment.byteSize)} ·{' '}
              {formatDateTime(attachment.createdAt)}
            </p>
          </div>
          {canParticipate ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending}
              onClick={() => onDownload(attachment)}
            >
              Descargar
            </Button>
          ) : null}
        </div>
      ))}
    </div>
  )
}

function AttachmentUpload({ ticketId }: { ticketId: string }) {
  const queryClient = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const mutation = useMutation({
    mutationFn: async (selected: File) =>
      addTicketAttachment(ticketId, {
        fileName: selected.name,
        mimeType: selected.type || 'application/octet-stream',
        contentBase64: await fileToBase64(selected),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ticketsKeys.detail(ticketId),
      })
      await queryClient.invalidateQueries({ queryKey: ['tickets', 'list'] })
      setFile(null)
      toast.success('Adjunto agregado')
    },
  })
  return (
    <div className="flex flex-col gap-3">
      <FileField
        id="ticket-attachment-file"
        label="Adjuntar archivo"
        value={file}
        onChange={setFile}
      />
      {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
      <div className="flex justify-end">
        <Button
          type="button"
          className="min-h-11"
          disabled={!file || mutation.isPending}
          onClick={() => file && mutation.mutate(file)}
        >
          {mutation.isPending ? 'Adjuntando…' : 'Adjuntar'}
        </Button>
      </div>
    </div>
  )
}

export function TicketAttachments({ ticket }: { ticket: TicketDetail }) {
  const { user, can } = useAuth()
  const canParticipate =
    user?.id === ticket.requesterId ||
    (can('tickets.attend') && can(ticketRequiredCapability(ticket.type)))
  const downloadMutation = useMutation({
    mutationFn: async (attachment: TicketAttachment) => {
      const blob = await downloadTicketAttachment(attachment.id)
      triggerDownload(blob, attachment)
    },
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Adjuntos</CardTitle>
        <CardDescription>
          Archivos guardados en el volumen privado.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <AttachmentList
          attachments={ticket.attachments}
          pending={downloadMutation.isPending}
          canParticipate={canParticipate}
          onDownload={(attachment) => downloadMutation.mutate(attachment)}
        />
        {downloadMutation.error ? (
          <ErrorAlert error={downloadMutation.error} />
        ) : null}
        {canParticipate ? <AttachmentUpload ticketId={ticket.id} /> : null}
      </CardContent>
    </Card>
  )
}

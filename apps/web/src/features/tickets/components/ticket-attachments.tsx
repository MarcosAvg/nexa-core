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
import { ticketsKeys } from '@/lib/query-keys'
import {
  addTicketAttachment,
  downloadTicketAttachment,
} from '../api/tickets-api'
import { formatBytes, formatDateTime } from '../domain/labels'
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
  onDownload,
}: {
  attachments: TicketAttachment[]
  pending: boolean
  onDownload: (attachment: TicketAttachment) => void
}) {
  if (attachments.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Sin archivos adjuntos.</p>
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
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => onDownload(attachment)}
          >
            Descargar
          </Button>
        </div>
      ))}
    </div>
  )
}

function AttachmentUpload({ ticketId }: { ticketId: string }) {
  const queryClient = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [inputKey, setInputKey] = useState(0)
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
      setInputKey((value) => value + 1)
      toast.success('Adjunto agregado')
    },
  })
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <label htmlFor="ticket-attachment-file" className="text-sm font-medium">
          Adjuntar archivo
        </label>
        <input
          key={inputKey}
          id="ticket-attachment-file"
          type="file"
          className="text-sm"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </div>
      {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
      <div className="flex justify-end">
        <Button
          type="button"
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
          onDownload={(attachment) => downloadMutation.mutate(attachment)}
        />
        {downloadMutation.error ? (
          <ErrorAlert error={downloadMutation.error} />
        ) : null}
        <AttachmentUpload ticketId={ticket.id} />
      </CardContent>
    </Card>
  )
}

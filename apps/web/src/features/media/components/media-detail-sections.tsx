import { Link } from '@tanstack/react-router'
import { ArrowLeft, Download } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { LocationNode } from '@/features/structure'
import {
  downloadSignedDocument,
  type SignedDocument,
} from '@/features/documents'
import { apiErrorMessage } from '@/lib/api-error'
import { endReasonLabels, mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'
import {
  mediaSearchSchema,
  type AssignmentHistory,
  type Media,
} from '../schemas'

const emptySearch = mediaSearchSchema.parse({})

export type MediaDetailActionsProps = {
  media: Media
  activeAssignment: AssignmentHistory | null
  canManage: boolean
  pending: boolean
  onEdit: () => void
  onPermissions: () => void
  onAssign: () => void
  onResponsiva: () => void
  onReturn: () => void
  onRetire: () => void
}

function MediaActionButtons(props: MediaDetailActionsProps) {
  const { media, activeAssignment, canManage, pending } = props
  if (!canManage) return null
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" onClick={props.onEdit}>
        Editar
      </Button>
      {media.status !== 'retired' ? (
        <Button type="button" variant="outline" onClick={props.onPermissions}>
          Permisos
        </Button>
      ) : null}
      {media.status === 'available' ? (
        <Button type="button" onClick={props.onAssign}>
          Asignar
        </Button>
      ) : null}
      {activeAssignment && activeAssignment.deliveredAt === null ? (
        <Button type="button" onClick={props.onResponsiva}>
          Registrar responsiva
        </Button>
      ) : null}
      {activeAssignment ? (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={props.onReturn}
        >
          Devolver
        </Button>
      ) : null}
      {media.status !== 'retired' ? (
        <Button
          type="button"
          variant="destructive"
          disabled={pending}
          onClick={props.onRetire}
        >
          Dar de baja
        </Button>
      ) : null}
    </div>
  )
}

export function MediaDetailHeader(props: MediaDetailActionsProps) {
  const { media } = props
  return (
    <div className="flex flex-col gap-3">
      <Link
        to="/medios"
        search={emptySearch}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Volver a medios
      </Link>
      <PageHeader
        title={media.identifier ?? 'Medio sin folio'}
        description={media.mediaTypeName}
        actions={
          <div className="hidden lg:block">
            <MediaActionButtons {...props} />
          </div>
        }
      >
        <div className="pt-1">
          <StatusBadge tone={mediaStatusTone(media.status)}>
            {mediaStatusLabels[media.status] ?? media.status}
          </StatusBadge>
        </div>
      </PageHeader>
    </div>
  )
}

export function MediaInfoCard({
  media,
  nodes,
}: {
  media: Media
  nodes: LocationNode[]
}) {
  const nodeNames = new Map(nodes.map((node) => [node.id, node.name]))
  return (
    <Card>
      <CardHeader>
        <CardTitle>Información del medio</CardTitle>
        <CardDescription>
          Permisos explícitos por nodo con control de acceso.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={mediaStatusTone(media.status)}>
            {mediaStatusLabels[media.status] ?? media.status}
          </StatusBadge>
          {media.notes ? (
            <span className="text-muted-foreground">{media.notes}</span>
          ) : null}
        </div>
        <p className="text-muted-foreground">
          Permisos:{' '}
          {media.permissionNodeIds.length === 0
            ? 'Sin permisos configurados'
            : media.permissionNodeIds
                .map((id) => nodeNames.get(id) ?? id)
                .join(', ')}
        </p>
      </CardContent>
    </Card>
  )
}

export function AssignmentsTable({ items }: { items: AssignmentHistory[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Historial de asignaciones</CardTitle>
        <CardDescription>
          Responsable actual e historial conservado.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin asignaciones.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Persona</th>
                  <th className="px-3 py-2 font-medium">Asignado</th>
                  <th className="px-3 py-2 font-medium">Entregado</th>
                  <th className="px-3 py-2 font-medium">Cierre</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="px-3 py-2">
                      <p className="font-medium">{item.personName}</p>
                      {item.endedAt === null ? (
                        <Badge variant="secondary">Activa</Badge>
                      ) : null}
                    </td>
                    <td className="px-3 py-2">
                      {item.assignedAt.slice(0, 10)}
                    </td>
                    <td className="px-3 py-2">
                      {item.deliveredAt ? item.deliveredAt.slice(0, 10) : '—'}
                    </td>
                    <td className="px-3 py-2">
                      {item.endReason
                        ? (endReasonLabels[item.endReason] ?? item.endReason)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function DocumentsList({ documents }: { documents: SignedDocument[] }) {
  const [downloading, setDownloading] = useState<string | null>(null)
  const download = async (document: SignedDocument) => {
    setDownloading(document.id)
    try {
      const blob = await downloadSignedDocument(document.id)
      const url = URL.createObjectURL(blob)
      const anchor = window.document.createElement('a')
      anchor.href = url
      anchor.download = `responsiva-${document.id}.pdf`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      toast.error(apiErrorMessage(error, 'No se pudo descargar la responsiva'))
    } finally {
      setDownloading(null)
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Responsivas</CardTitle>
        <CardDescription>
          Documentos firmados e inmutables del medio.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        {documents.length === 0 ? (
          <p className="text-muted-foreground">Sin responsivas registradas.</p>
        ) : (
          documents.map((document) => (
            <div
              key={document.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
            >
              <span>
                {document.kind === 'generated'
                  ? `Generada · v${document.templateVersion ?? 1}`
                  : 'PDF adjunto'}{' '}
                · {document.signedAt.slice(0, 10)}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={downloading === document.id}
                onClick={() => void download(document)}
              >
                <Download aria-hidden="true" />
                Descargar
              </Button>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}

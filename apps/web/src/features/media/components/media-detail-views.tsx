import type { ReactNode } from 'react'

import { DetailPanel } from '@/components/shared/detail-panel'
import { ErrorAlert } from '@/components/shared/error-alert'
import { DetailRow, PanelSection } from '@/components/shared/panel-kit'
import { StatusBadge } from '@/components/shared/status-badge'
import type { SignedDocument } from '@/features/documents'
import type { Building } from '@/features/structure'
import { endReasonLabels, mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'
import type { AssignmentHistory, Media } from '../schemas'
import {
  MediaActionButtons,
  type MediaDetailActionsProps,
} from './media-actions'
import {
  AssignmentsTable,
  DocumentsList,
  MediaDetailHeader,
  MediaInfoCard,
} from './media-detail-sections'
import { MediaMobileActions } from './media-mobile-actions'
import { MediaPanelDocuments } from './media-panel-documents'

type BodyProps = {
  media: Media
  assignments: AssignmentHistory[]
  documents: SignedDocument[]
  buildings: Building[]
}

function MediaBody({ media, assignments, documents, buildings }: BodyProps) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex flex-col gap-4">
        <MediaInfoCard media={media} buildings={buildings} />
        <AssignmentsTable items={assignments} />
      </div>
      <DocumentsList documents={documents} />
    </div>
  )
}

function MediaPanelInfo({
  media,
  buildings,
}: Omit<BodyProps, 'assignments' | 'documents'>) {
  const names = new Map(buildings.map((item) => [item.id, item.name]))
  const buildingsText =
    media.typeBuildingIds.length === 0
      ? 'Sin edificios configurados'
      : media.typeBuildingIds.map((id) => names.get(id) ?? id).join(', ')
  return (
    <PanelSection title="Información del medio">
      <div className="flex flex-col divide-y">
        <DetailRow label="Tipo" value={media.mediaTypeName} />
        <DetailRow
          label="Folio"
          value={media.identifier ?? 'Sin folio'}
          copyValue={media.identifier ?? undefined}
        />
        <DetailRow label="Edificios del tipo" value={buildingsText} />
        <DetailRow
          label="Habilita pisos"
          value={media.hasFloors ? 'Sí' : 'No'}
        />
        <DetailRow
          label="Requiere programación"
          value={media.requiresProgramming ? 'Sí' : 'No'}
        />
        <DetailRow
          label="Requiere responsiva"
          value={media.requiresResponsiva ? 'Sí' : 'No'}
        />
        <DetailRow
          label="Requiere folio"
          value={media.requiresIdentifier ? 'Sí' : 'No'}
        />
        <DetailRow label="Notas" value={media.notes ?? '—'} />
      </div>
    </PanelSection>
  )
}

function MediaPanelAssignment({
  items,
  requiresProgramming,
}: {
  items: AssignmentHistory[]
  requiresProgramming: boolean
}) {
  const active = items.find((item) => item.endedAt === null)
  return (
    <PanelSection title="Asignación actual">
      {active ? (
        <div className="flex flex-col divide-y">
          <DetailRow label="Persona" value={active.personName} />
          <DetailRow label="Asignado" value={active.assignedAt.slice(0, 10)} />
          <DetailRow
            label="Programado"
            value={
              !requiresProgramming
                ? 'No requerida'
                : (active.programmedAt?.slice(0, 10) ?? 'Pendiente')
            }
          />
          <DetailRow
            label="Entregado"
            value={active.deliveredAt?.slice(0, 10) ?? 'Pendiente'}
          />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Sin asignación activa.</p>
      )}
    </PanelSection>
  )
}

function MediaHistory({ items }: { items: AssignmentHistory[] }) {
  return (
    <PanelSection title="Historial de asignaciones">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin asignaciones.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="pb-2 font-medium">Persona</th>
                <th className="pb-2 font-medium">Asignado</th>
                <th className="pb-2 font-medium">Entregado</th>
                <th className="pb-2 font-medium">Cierre</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t">
                  <td className="py-2 pr-2">
                    <p className="font-medium">{item.personName}</p>
                    {item.endedAt === null ? (
                      <StatusBadge tone="info">Activa</StatusBadge>
                    ) : null}
                  </td>
                  <td className="py-2 pr-2">{item.assignedAt.slice(0, 10)}</td>
                  <td className="py-2 pr-2">
                    {item.deliveredAt?.slice(0, 10) ?? '—'}
                  </td>
                  <td className="py-2">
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
    </PanelSection>
  )
}

function MediaPanelBody({
  media,
  assignments,
  documents,
  buildings,
  actionProps,
}: BodyProps & { actionProps: MediaDetailActionsProps }) {
  return (
    <div className="flex flex-col gap-6">
      <PanelSection title="Resumen">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={mediaStatusTone(media.status)}>
            {mediaStatusLabels[media.status] ?? media.status}
          </StatusBadge>
          {media.assignedPersonName ? (
            <span className="text-sm text-muted-foreground">
              Asignado a {media.assignedPersonName}
            </span>
          ) : null}
        </div>
      </PanelSection>
      <PanelSection title="Acciones">
        <MediaActionButtons {...actionProps} />
      </PanelSection>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex flex-col gap-6">
          <MediaPanelInfo media={media} buildings={buildings} />
          <MediaPanelAssignment
            items={assignments}
            requiresProgramming={media.requiresProgramming}
          />
          <MediaHistory items={assignments} />
        </div>
        <div className="flex flex-col gap-6">
          <MediaPanelDocuments documents={documents} />
        </div>
      </div>
    </div>
  )
}

type ViewProps = BodyProps & {
  actionProps: MediaDetailActionsProps
  overlays: ReactNode
  error?: unknown
  onClose?: () => void
}

export function MediaPanelView({
  media,
  assignments,
  documents,
  buildings,
  actionProps,
  overlays,
  error,
  onClose = () => {},
}: ViewProps) {
  return (
    <>
      <DetailPanel
        open
        title="Detalles del medio"
        subtitle={`${media.identifier ?? 'Sin folio'} · ${media.mediaTypeName}`}
        onClose={onClose}
      >
        {error ? <ErrorAlert error={error} /> : null}
        <MediaPanelBody
          media={media}
          assignments={assignments}
          documents={documents}
          buildings={buildings}
          actionProps={actionProps}
        />
      </DetailPanel>
      {overlays}
    </>
  )
}

export function MediaPageView({
  media,
  assignments,
  documents,
  buildings,
  actionProps,
  overlays,
  error,
}: ViewProps) {
  return (
    <>
      <MediaDetailHeader {...actionProps} />
      <MediaMobileActions {...actionProps} />
      {error ? <ErrorAlert error={error} /> : null}
      <MediaBody
        media={media}
        assignments={assignments}
        documents={documents}
        buildings={buildings}
      />
      {overlays}
    </>
  )
}

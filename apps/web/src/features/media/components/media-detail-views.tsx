import type { ReactNode } from 'react'

import { DetailPanel } from '@/components/shared/detail-panel'
import { ErrorAlert } from '@/components/shared/error-alert'
import { MediaTypeLabel } from '@/components/shared/media-type-label'
import {
  DetailRow,
  InfoBlock,
  InfoCard,
  PanelSection,
} from '@/components/shared/panel-kit'
import { StatusBadge } from '@/components/shared/status-badge'
import { SignedDocumentsPanel, type SignedDocument } from '@/features/documents'
import type { Building } from '@/features/structure'
import { endReasonLabels, mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'
import type { AssignmentHistory, Media } from '../schemas'
import type { MediaDetailActionsProps } from './media-actions'
import {
  AssignmentsTable,
  DocumentsList,
  MediaDetailHeader,
  MediaInfoCard,
} from './media-detail-sections'
import { MediaMobileActions } from './media-mobile-actions'
import { MediaQuickActions } from './media-quick-actions'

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

function MediaGeneralRows({
  media,
  buildings,
}: {
  media: Media
  buildings: Building[]
}) {
  const names = new Map(buildings.map((item) => [item.id, item.name]))
  const buildingsText =
    media.typeBuildingIds.length === 0
      ? 'Sin edificios configurados'
      : media.typeBuildingIds.map((id) => names.get(id) ?? id).join(', ')
  return (
    <div className="flex flex-col divide-y">
      <DetailRow
        label="Tipo"
        value={
          <MediaTypeLabel
            name={media.mediaTypeName}
            color={media.mediaTypeColor}
            variant="badge"
            className="justify-end"
          />
        }
      />
      <DetailRow
        label="Folio"
        value={media.identifier ?? 'Sin folio'}
        copyValue={media.identifier ?? undefined}
      />
      <DetailRow label="Edificios del tipo" value={buildingsText} />
      <DetailRow label="Habilita pisos" value={media.hasFloors ? 'Sí' : 'No'} />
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
  )
}

function CurrentAssignment({
  items,
  requiresProgramming,
}: {
  items: AssignmentHistory[]
  requiresProgramming: boolean
}) {
  const active = items.find((item) => item.endedAt === null)
  return (
    <InfoBlock title="Asignación actual">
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
    </InfoBlock>
  )
}

function MediaHistory({ items }: { items: AssignmentHistory[] }) {
  return (
    <PanelSection title="Asignaciones" framed={false}>
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
          Sin asignaciones registradas.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card p-4">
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
      <InfoCard title="Información general">
        <MediaGeneralRows media={media} buildings={buildings} />
        <CurrentAssignment
          items={assignments}
          requiresProgramming={media.requiresProgramming}
        />
        <InfoBlock title="Estado">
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
        </InfoBlock>
      </InfoCard>
      <MediaQuickActions actionProps={actionProps} />
      <MediaHistory items={assignments} />
      <SignedDocumentsPanel
        title="Historial de responsivas"
        documents={documents}
        emptyText="No hay responsivas firmadas registradas."
      />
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

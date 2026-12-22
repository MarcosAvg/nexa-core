import type { ReactNode } from 'react'

import { DetailPanel } from '@/components/shared/detail-panel'
import { ErrorAlert } from '@/components/shared/error-alert'
import { StatusBadge } from '@/components/shared/status-badge'
import type { SignedDocument } from '@/features/documents'
import type { Building } from '@/features/structure'
import { mediaStatusLabels } from '../domain/labels'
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
        title={media.identifier ?? 'Medio sin folio'}
        subtitle={media.mediaTypeName}
        badges={
          <StatusBadge tone={mediaStatusTone(media.status)}>
            {mediaStatusLabels[media.status] ?? media.status}
          </StatusBadge>
        }
        actions={<MediaActionButtons {...actionProps} />}
        onClose={onClose}
      >
        {error ? <ErrorAlert error={error} /> : null}
        <MediaBody
          media={media}
          assignments={assignments}
          documents={documents}
          buildings={buildings}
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

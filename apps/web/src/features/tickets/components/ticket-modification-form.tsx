import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { ResolutionNoteField } from '@/components/shared/resolution-note-field'
import type { TicketMediaAssignment } from '../api/tickets-api'
import type { TicketOptions } from '../schemas'
import { CreationMediaSection } from './ticket-creation-media'

export function ModificationResolveForm({
  ticketId,
  requirements,
  personName,
  canManageMedia,
  onAssignmentChange,
  note,
  onNoteChange,
  error,
  pending,
  onClose,
}: {
  ticketId: string
  requirements: TicketOptions['mediaTypes']
  personName: string
  canManageMedia: boolean
  onAssignmentChange: (
    mediaTypeId: string,
    value: TicketMediaAssignment | null,
  ) => void
  note: string
  onNoteChange: (value: string) => void
  error: unknown
  pending: boolean
  onClose: () => void
}) {
  return (
    <>
      <CreationMediaSection
        ticketId={ticketId}
        requirements={requirements}
        personName={personName}
        canManageMedia={canManageMedia}
        onAssignmentChange={onAssignmentChange}
      />
      <FormSection title="Resolución" className="gap-3 p-3">
        <ResolutionNoteField value={note} onChange={onNoteChange} />
      </FormSection>
      <FormActions
        error={error}
        isPending={pending}
        submitLabel="Resolver"
        onCancel={onClose}
      />
    </>
  )
}

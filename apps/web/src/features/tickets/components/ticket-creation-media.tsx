import { FormSection } from '@/components/shared/form-section'
import type { TicketMediaAssignment } from '../api/tickets-api'
import type { TicketOptions } from '../schemas'
import { CreationMediaBlock } from './ticket-creation-media-block'

export function CreationMediaSection({
  ticketId,
  requirements,
  personName,
  canManageMedia,
  onAssignmentChange,
  onRemoveFloors,
}: {
  ticketId: string
  requirements: TicketOptions['mediaTypes']
  personName: string
  canManageMedia: boolean
  onAssignmentChange: (
    mediaTypeId: string,
    value: TicketMediaAssignment | null,
  ) => void
  onRemoveFloors?: (mediaTypeId: string) => void
}) {
  if (requirements.length === 0) return null
  return (
    <FormSection title="Medios de acceso" className="gap-3 p-3">
      {!canManageMedia ? (
        <p className="text-sm text-muted-foreground">
          No tienes permiso para asignar medios de acceso. Puedes resolver sin
          medios
          {onRemoveFloors
            ? ', quitar los pisos que no puedas cubrir o anotarlo en la resolución.'
            : ' o anotarlo en la resolución.'}
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Asigna un medio por cada tipo requerido por los pisos seleccionados.
          </p>
          {requirements.map((mediaType) => (
            <CreationMediaBlock
              key={mediaType.id}
              ticketId={ticketId}
              mediaType={mediaType}
              personName={personName}
              onChange={onAssignmentChange}
              onRemoveFloors={onRemoveFloors}
            />
          ))}
        </>
      )}
    </FormSection>
  )
}

import { useState } from 'react'

import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Select } from '@/components/ui/select'
import { ticketTypeLabels } from '../domain/labels'
import { TICKET_TYPES, type TicketType } from '../domain/ticket-rules'
import { TicketCreationForm } from './ticket-creation-form'
import { TicketTargetForm } from './ticket-target-form'

export function TicketCreateDialog({
  onClose,
  initialType = 'modification',
  initialTargetMediaId,
  initialTargetPersonId,
  initialOldMediaId,
}: {
  onClose: () => void
  initialType?: TicketType
  initialTargetMediaId?: string
  initialTargetPersonId?: string
  initialOldMediaId?: string
}) {
  const [type, setType] = useState<TicketType>(initialType)
  return (
    <Modal open onClose={onClose} title="Nuevo tiquete">
      <div className="flex flex-col gap-4">
        <FormSection title="Tipo de tiquete">
          <div className="flex flex-col gap-2">
            <label htmlFor="ticket-type" className="text-sm font-medium">
              Tipo de tiquete
            </label>
            <Select
              id="ticket-type"
              value={type}
              onChange={(event) => {
                const next = TICKET_TYPES.find(
                  (item) => item === event.target.value,
                )
                if (next) setType(next)
              }}
            >
              {TICKET_TYPES.map((item) => (
                <option key={item} value={item}>
                  {ticketTypeLabels[item] ?? item}
                </option>
              ))}
            </Select>
          </div>
        </FormSection>
        {type === 'creation' ? (
          <TicketCreationForm key="creation" onClose={onClose} />
        ) : (
          <TicketTargetForm
            key={type}
            type={type}
            initialTargetMediaId={initialTargetMediaId}
            initialTargetPersonId={initialTargetPersonId}
            initialOldMediaId={initialOldMediaId}
            onClose={onClose}
          />
        )}
      </div>
    </Modal>
  )
}

import { Modal } from '@/components/shared/modal'
import type { TicketDetail } from '../schemas'
import { TicketCreationResolve } from './ticket-creation-resolve'
import { TicketModificationResolve } from './ticket-modification-resolve'
import { TicketReplacementResolve } from './ticket-replacement-resolve'
import { SimpleResolveFields } from './ticket-simple-resolve'
import { TicketWarnings } from './ticket-warnings'

export function TicketResolveDialog({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  return (
    <Modal open onClose={onClose} title="Resolver tiquet">
      <div className="flex flex-col gap-4">
        <TicketWarnings warnings={ticket.warnings} />
        {ticket.type === 'creation' ? (
          <TicketCreationResolve ticket={ticket} onClose={onClose} />
        ) : ticket.type === 'modification' ? (
          <TicketModificationResolve ticket={ticket} onClose={onClose} />
        ) : ticket.type === 'replacement' ? (
          <TicketReplacementResolve ticket={ticket} onClose={onClose} />
        ) : (
          <SimpleResolveFields ticket={ticket} onClose={onClose} />
        )}
      </div>
    </Modal>
  )
}

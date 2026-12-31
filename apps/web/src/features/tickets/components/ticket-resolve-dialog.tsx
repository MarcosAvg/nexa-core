import { Modal } from '@/components/shared/modal'
import type { TicketDetail } from '../schemas'
import { TicketAssignmentResolve } from './ticket-assignment-resolve'
import { TicketCreationResolve } from './ticket-creation-resolve'
import { TicketFailureResolve } from './ticket-failure-resolve'
import { TicketModificationResolve } from './ticket-modification-resolve'
import { TicketNoChangeAction } from './ticket-no-change-action'
import { TicketReplacementResolve } from './ticket-replacement-resolve'
import { SimpleResolveFields } from './ticket-simple-resolve'
import { TicketWarnings } from './ticket-warnings'

const SIZE_BY_TYPE: Record<string, string> = {
  creation: 'sm:max-w-4xl',
  modification: 'sm:max-w-4xl',
  replacement: 'sm:max-w-2xl',
  assignment: 'sm:max-w-xl',
  failure_report: 'sm:max-w-xl',
  block: 'sm:max-w-lg',
  termination: 'sm:max-w-lg',
}

function ResolveBody({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  if (ticket.type === 'creation') {
    return <TicketCreationResolve ticket={ticket} onClose={onClose} />
  }
  if (ticket.type === 'modification') {
    return <TicketModificationResolve ticket={ticket} onClose={onClose} />
  }
  if (ticket.type === 'replacement') {
    return <TicketReplacementResolve ticket={ticket} onClose={onClose} />
  }
  if (ticket.type === 'assignment') {
    return <TicketAssignmentResolve ticket={ticket} onClose={onClose} />
  }
  if (ticket.type === 'failure_report') {
    return <TicketFailureResolve ticket={ticket} onClose={onClose} />
  }
  return <SimpleResolveFields ticket={ticket} onClose={onClose} />
}

function dialogCopy(ticket: TicketDetail) {
  if (ticket.type === 'creation') {
    return {
      title: 'Resolver alta',
      description:
        ticket.description || 'Revisa los datos solicitados y crea la persona.',
    }
  }
  if (ticket.type === 'modification') {
    return {
      title: 'Resolver modificación',
      description:
        ticket.description ||
        'Comparación de datos actuales vs. datos propuestos.',
    }
  }
  if (ticket.type === 'assignment') {
    return {
      title: 'Resolver asignación',
      description:
        ticket.description ||
        'Busca un folio disponible o crea uno nuevo para la persona.',
    }
  }
  if (ticket.type === 'failure_report') {
    return {
      title: 'Resolver reporte de falla',
      description:
        ticket.description ||
        'Indica el resultado de la falla y, si aplica, el medio de reemplazo.',
    }
  }
  return {
    title: 'Resolver tiquet',
    description: 'Revisa la solicitud y confirma los datos antes de aplicarla.',
  }
}

export function TicketResolveDialog({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const copy = dialogCopy(ticket)
  return (
    <Modal
      open
      onClose={onClose}
      title={copy.title}
      description={copy.description}
      className={SIZE_BY_TYPE[ticket.type]}
      fullScreenOnMobile
    >
      <div className="flex flex-col gap-4 sm:gap-5">
        <TicketWarnings warnings={ticket.warnings} />
        <TicketNoChangeAction ticket={ticket} onClose={onClose} />
        <ResolveBody ticket={ticket} onClose={onClose} />
      </div>
    </Modal>
  )
}

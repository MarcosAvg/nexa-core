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
  replacement: 'sm:max-w-xl',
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

const DIALOG_COPY: Record<string, { title: string; fallback: string }> = {
  creation: {
    title: 'Resolver alta',
    fallback: 'Revisa los datos solicitados y crea la persona.',
  },
  modification: {
    title: 'Resolver modificación',
    fallback: 'Comparación de datos actuales vs. datos propuestos.',
  },
  replacement: {
    title: 'Resolver reposición',
    fallback: 'Elige el medio de reemplazo y el destino del medio anterior.',
  },
  assignment: {
    title: 'Resolver asignación',
    fallback: 'Busca un folio disponible o crea uno nuevo para la persona.',
  },
  failure_report: {
    title: 'Resolver reporte de falla',
    fallback:
      'Indica el resultado de la falla y, si aplica, el medio de reemplazo.',
  },
}

function dialogCopy(ticket: TicketDetail) {
  const copy = DIALOG_COPY[ticket.type]
  if (!copy) {
    return {
      title: 'Resolver tiquet',
      description:
        'Revisa la solicitud y confirma los datos antes de aplicarla.',
    }
  }
  return {
    title: copy.title,
    description: ticket.description || copy.fallback,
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

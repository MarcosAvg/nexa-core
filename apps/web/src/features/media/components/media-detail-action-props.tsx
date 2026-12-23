import type { ConfirmRequest } from '@/components/shared/use-confirm-action'
import type { AssignmentHistory, Media } from '../schemas'
import type { MediaDetailActionsProps } from './media-actions'

type Confirmer = {
  ask: (request: ConfirmRequest) => void
}

type DialogControls = {
  setShowForm: (value: boolean) => void
  setShowAssign: (value: boolean) => void
  setShowResponsiva: (value: boolean) => void
  setShowFailure: (value: boolean) => void
}

type MediaActionMutations = {
  programMutation: { mutate: (id: string) => void }
  deliverMutation: { mutate: (id: string) => void }
  returnMutation: { mutate: (id: string) => void }
}

function programRequest(
  mediaLabel: string,
  onConfirm: () => void,
): ConfirmRequest {
  return {
    title: 'Programar medio',
    message: `Se registrará la programación de ${mediaLabel}.`,
    confirmLabel: 'Programar',
    tone: 'default',
    onConfirm,
  }
}

function deliverRequest(
  mediaLabel: string,
  onConfirm: () => void,
): ConfirmRequest {
  return {
    title: 'Entregar medio',
    message: `Se marcará ${mediaLabel} como entregado.`,
    confirmLabel: 'Entregar',
    tone: 'success',
    details: (
      <p className="text-xs text-muted-foreground">
        La persona podrá usar el medio según sus accesos autorizados.
      </p>
    ),
    onConfirm,
  }
}

function returnRequest(
  mediaLabel: string,
  onConfirm: () => void,
): ConfirmRequest {
  return {
    title: 'Desvincular medio',
    message: `El medio ${mediaLabel} se desasignará de la persona y volverá a disponible.`,
    confirmLabel: 'Desvincular',
    tone: 'destructive',
    onConfirm,
  }
}

export function mediaDetailActionProps(input: {
  media: Media
  activeAssignment: AssignmentHistory | null
  canManage: boolean
  canReport: boolean
  pending: boolean
  dialogs: DialogControls
  actions: MediaActionMutations
  confirm: Confirmer
  onReplace?: () => void
}): MediaDetailActionsProps {
  const {
    media,
    activeAssignment,
    canManage,
    canReport,
    pending,
    dialogs,
    actions,
    confirm,
  } = input
  const assignmentId = activeAssignment?.id
  const mediaLabel = media.identifier ?? media.mediaTypeName
  return {
    media,
    activeAssignment,
    canManage,
    canReport,
    pending,
    onEdit: () => dialogs.setShowForm(true),
    onAssign: () => dialogs.setShowAssign(true),
    onResponsiva: () => dialogs.setShowResponsiva(true),
    onProgram: () => {
      if (!assignmentId) return
      confirm.ask(
        programRequest(mediaLabel, () =>
          actions.programMutation.mutate(assignmentId),
        ),
      )
    },
    onDeliver: () => {
      if (!assignmentId) return
      confirm.ask(
        deliverRequest(mediaLabel, () =>
          actions.deliverMutation.mutate(assignmentId),
        ),
      )
    },
    onReturn: () => {
      if (!assignmentId) return
      confirm.ask(
        returnRequest(mediaLabel, () =>
          actions.returnMutation.mutate(assignmentId),
        ),
      )
    },
    onReplace: input.onReplace,
    onReportFailure: () => dialogs.setShowFailure(true),
  }
}

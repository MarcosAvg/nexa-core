import type { AssignmentHistory, Media } from '../schemas'

export type MediaDetailActionsProps = {
  media: Media
  activeAssignment: AssignmentHistory | null
  canManage: boolean
  pending: boolean
  onEdit: () => void
  onAssign: () => void
  onResponsiva: () => void
  onProgram: () => void
  onDeliver: () => void
  onReturn: () => void
  onReplace?: () => void
}

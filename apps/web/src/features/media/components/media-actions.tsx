import { EllipsisIcon } from 'lucide-react'
import { Fragment } from 'react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  primaryMediaAction,
  secondaryMediaActions,
  type MediaActionKey,
} from '../domain/actions'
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
  onRetire: () => void
}

const actionLabels: Record<MediaActionKey, string> = {
  edit: 'Editar',
  assign: 'Asignar',
  responsiva: 'Registrar responsiva',
  program: 'Registrar programación',
  deliver: 'Marcar entregado',
  return: 'Devolver',
  retire: 'Dar de baja',
}

function runAction(props: MediaDetailActionsProps, key: MediaActionKey) {
  if (key === 'edit') props.onEdit()
  else if (key === 'assign') props.onAssign()
  else if (key === 'responsiva') props.onResponsiva()
  else if (key === 'program') props.onProgram()
  else if (key === 'deliver') props.onDeliver()
  else if (key === 'return') props.onReturn()
  else props.onRetire()
}

function actionDisabled(props: MediaDetailActionsProps, key: MediaActionKey) {
  return props.pending && (key === 'return' || key === 'retire')
}

function actionState(props: MediaDetailActionsProps) {
  return {
    status: props.media.status,
    hasActiveAssignment: props.activeAssignment !== null,
    isDelivered: props.activeAssignment?.deliveredAt != null,
    isProgrammed: props.activeAssignment?.programmedAt != null,
    requiresProgramming: props.media.requiresProgramming,
    requiresResponsiva: props.media.requiresResponsiva,
    canManage: props.canManage,
  }
}

export function MediaActionButtons(props: MediaDetailActionsProps) {
  const state = actionState(props)
  const primary = primaryMediaAction(state)
  const secondary = secondaryMediaActions(state, primary)
  if (!props.canManage || !primary) return null
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        disabled={actionDisabled(props, primary)}
        onClick={() => runAction(props, primary)}
      >
        {actionLabels[primary]}
      </Button>
      {secondary.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="gap-1"
              aria-label="Más acciones"
              disabled={props.pending}
            >
              <EllipsisIcon aria-hidden="true" />
              Más
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {secondary.map((key, index) => (
              <Fragment key={key}>
                {index > 0 ? <DropdownMenuSeparator /> : null}
                <DropdownMenuItem
                  className={key === 'retire' ? 'text-destructive' : undefined}
                  disabled={actionDisabled(props, key)}
                  onSelect={() => runAction(props, key)}
                >
                  {actionLabels[key]}
                </DropdownMenuItem>
              </Fragment>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  )
}

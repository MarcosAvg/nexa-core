import { EllipsisIcon } from 'lucide-react'
import { Fragment } from 'react'

import { MobileActionBar } from '@/components/shared/mobile-action-bar'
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
import type { MediaDetailActionsProps } from './media-actions'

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

type Action = {
  key: MediaActionKey
  label: string
  destructive?: boolean
  disabled?: boolean
  run: () => void
}

function primaryAction(props: MediaDetailActionsProps): Action | null {
  const key = primaryMediaAction({
    status: props.media.status,
    hasActiveAssignment: props.activeAssignment !== null,
    isDelivered: props.activeAssignment?.deliveredAt != null,
    isProgrammed: props.activeAssignment?.programmedAt != null,
    requiresProgramming: props.media.requiresProgramming,
    requiresResponsiva: props.media.requiresResponsiva,
    canManage: props.canManage,
  })
  if (!key) return null
  return {
    key,
    label: actionLabels[key],
    disabled: props.pending && key === 'assign',
    run: () => runAction(props, key),
  }
}

function secondaryActions(
  props: MediaDetailActionsProps,
  primary: Action | null,
): Action[] {
  const keys = secondaryMediaActions(
    {
      status: props.media.status,
      hasActiveAssignment: props.activeAssignment !== null,
      isDelivered: props.activeAssignment?.deliveredAt != null,
      isProgrammed: props.activeAssignment?.programmedAt != null,
      requiresProgramming: props.media.requiresProgramming,
      requiresResponsiva: props.media.requiresResponsiva,
      canManage: props.canManage,
    },
    primary?.key ?? null,
  )
  return keys.map((key) => ({
    key,
    label: actionLabels[key],
    destructive: key === 'retire',
    disabled: props.pending && (key === 'return' || key === 'retire'),
    run: () => runAction(props, key),
  }))
}

export function MediaMobileActions(props: MediaDetailActionsProps) {
  const primary = primaryAction(props)
  const secondary = secondaryActions(props, primary)
  if (!primary && secondary.length === 0) return null
  return (
    <MobileActionBar>
      <div className="flex items-center gap-2">
        {primary ? (
          <Button
            type="button"
            className="min-h-12 flex-1"
            disabled={props.pending}
            onClick={primary.run}
          >
            {primary.label}
          </Button>
        ) : null}
        {secondary.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="min-h-12 gap-1"
                aria-label="Más acciones"
                disabled={props.pending}
              >
                <EllipsisIcon aria-hidden="true" />
                Más
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-48">
              {secondary.map((action, index) => (
                <Fragment key={action.key}>
                  {index > 0 ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuItem
                    className={
                      action.destructive ? 'text-destructive' : undefined
                    }
                    disabled={action.disabled}
                    onSelect={action.run}
                  >
                    {action.label}
                  </DropdownMenuItem>
                </Fragment>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </MobileActionBar>
  )
}

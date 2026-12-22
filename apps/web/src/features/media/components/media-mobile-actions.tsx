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
import type { MediaDetailActionsProps } from './media-detail-sections'

type Action = {
  key: string
  label: string
  destructive?: boolean
  disabled?: boolean
  run: () => void
}

function primaryAction(props: MediaDetailActionsProps): Action | null {
  const { media, activeAssignment, canManage } = props
  if (!canManage) return null
  if (media.status === 'available') {
    return { key: 'assign', label: 'Asignar', run: props.onAssign }
  }
  if (activeAssignment && activeAssignment.deliveredAt === null) {
    return {
      key: 'responsiva',
      label: 'Registrar responsiva',
      run: props.onResponsiva,
    }
  }
  return { key: 'edit', label: 'Editar', run: props.onEdit }
}

function secondaryActions(
  props: MediaDetailActionsProps,
  primary: Action | null,
): Action[] {
  const { media, activeAssignment, canManage, pending } = props
  if (!canManage) return []
  const actions: Action[] = []
  if (primary?.key !== 'edit') {
    actions.push({ key: 'edit', label: 'Editar', run: props.onEdit })
  }
  if (media.status !== 'retired') {
    actions.push({
      key: 'permissions',
      label: 'Permisos',
      run: props.onPermissions,
    })
  }
  if (activeAssignment) {
    actions.push({
      key: 'return',
      label: 'Devolver',
      disabled: pending,
      run: props.onReturn,
    })
  }
  if (media.status !== 'retired') {
    actions.push({
      key: 'retire',
      label: 'Dar de baja',
      destructive: true,
      disabled: pending,
      run: props.onRetire,
    })
  }
  return actions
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

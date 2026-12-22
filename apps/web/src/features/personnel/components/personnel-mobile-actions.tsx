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
import type { Personnel } from '../schemas'

export type PersonnelActionProps = {
  person: Personnel
  pending: boolean
  onEdit: () => void
  onBlock: () => void
  onUnblock: () => void
  onTerminate: () => void
  onReactivate: () => void
}

type MenuAction = {
  key: string
  label: string
  destructive?: boolean
  disabled?: boolean
  onClick: () => void
}

function menuActions(props: PersonnelActionProps): MenuAction[] {
  const { person, pending, onBlock, onUnblock, onReactivate, onTerminate } =
    props
  const status = person.administrativeStatus
  const actions: MenuAction[] = []
  if (status === 'active') {
    actions.push({
      key: 'block',
      label: 'Bloquear',
      disabled: pending,
      onClick: onBlock,
    })
  }
  if (status === 'blocked') {
    actions.push({
      key: 'unblock',
      label: 'Desbloquear',
      disabled: pending,
      onClick: onUnblock,
    })
  }
  if (status === 'terminated') {
    actions.push({
      key: 'reactivate',
      label: 'Reactivar',
      disabled: pending,
      onClick: onReactivate,
    })
  }
  if (status !== 'terminated') {
    actions.push({
      key: 'terminate',
      label: 'Dar de baja',
      destructive: true,
      disabled: pending,
      onClick: onTerminate,
    })
  }
  return actions
}

export function PersonnelMobileActions(props: PersonnelActionProps) {
  const actions = menuActions(props)
  return (
    <MobileActionBar>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          className="min-h-12 flex-1"
          onClick={props.onEdit}
        >
          Editar
        </Button>
        {actions.length > 0 ? (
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
              {actions.map((action, index) => (
                <Fragment key={action.key}>
                  {index > 0 ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuItem
                    className={
                      action.destructive ? 'text-destructive' : undefined
                    }
                    disabled={action.disabled}
                    onSelect={action.onClick}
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

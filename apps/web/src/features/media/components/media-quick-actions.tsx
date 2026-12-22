import {
  Check,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  Trash2,
} from 'lucide-react'
import type { ReactNode } from 'react'

import {
  PanelSection,
  QuickAction,
  QuickActionGrid,
} from '@/components/shared/panel-kit'
import {
  primaryMediaAction,
  secondaryMediaActions,
  type MediaActionKey,
} from '../domain/actions'
import type { MediaDetailActionsProps } from './media-actions'

type QuickActionConfig = {
  icon: ReactNode
  label: string
  run: () => void
  destructive?: boolean
}

function mediaActionConfig(
  key: MediaActionKey,
  props: MediaDetailActionsProps,
): QuickActionConfig {
  const icon = (name: ReactNode) => (
    <span aria-hidden="true" className="[&>svg]:size-4">
      {name}
    </span>
  )
  if (key === 'edit') {
    return { icon: icon(<Pencil />), label: 'Editar', run: props.onEdit }
  }
  if (key === 'assign') {
    return { icon: icon(<Plus />), label: 'Asignar', run: props.onAssign }
  }
  if (key === 'responsiva') {
    return {
      icon: icon(<FileText />),
      label: 'Responsiva',
      run: props.onResponsiva,
    }
  }
  if (key === 'program') {
    return {
      icon: icon(<Settings />),
      label: 'Programar',
      run: props.onProgram,
    }
  }
  if (key === 'deliver') {
    return { icon: icon(<Check />), label: 'Entregar', run: props.onDeliver }
  }
  if (key === 'return') {
    return { icon: icon(<RotateCcw />), label: 'Devolver', run: props.onReturn }
  }
  return {
    icon: icon(<Trash2 />),
    label: 'Dar de baja',
    run: props.onRetire,
    destructive: true,
  }
}

export function MediaQuickActions({
  actionProps,
}: {
  actionProps: MediaDetailActionsProps
}) {
  const state = {
    status: actionProps.media.status,
    hasActiveAssignment: actionProps.activeAssignment !== null,
    isDelivered: actionProps.activeAssignment?.deliveredAt != null,
    isProgrammed: actionProps.activeAssignment?.programmedAt != null,
    requiresProgramming: actionProps.media.requiresProgramming,
    requiresResponsiva: actionProps.media.requiresResponsiva,
    canManage: actionProps.canManage,
  }
  const primary = primaryMediaAction(state)
  const keys = [
    ...new Set([
      ...(primary ? [primary] : []),
      ...secondaryMediaActions(state, primary),
    ]),
  ]
  if (keys.length === 0) return null
  return (
    <PanelSection title="Acciones rápidas" framed={false}>
      <QuickActionGrid>
        {keys.map((key) => {
          const action = mediaActionConfig(key, actionProps)
          return (
            <QuickAction
              key={key}
              icon={action.icon}
              label={action.label}
              destructive={action.destructive}
              disabled={actionProps.pending}
              onClick={action.run}
            />
          )
        })}
      </QuickActionGrid>
    </PanelSection>
  )
}
